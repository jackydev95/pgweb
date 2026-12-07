package api

import (
	"errors"
	"fmt"
	"net"
	neturl "net/url"
	"os"
	"os/user"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/lib/pq"

	"github.com/sosedoff/pgweb/pkg/client"
	"github.com/sosedoff/pgweb/pkg/command"
	"github.com/sosedoff/pgweb/pkg/connection"
)

type localhostCandidate struct {
	Host     string
	Port     string
	User     string
	Password string
	Database string
	SSLMode  string
}

type LocalhostInstance struct {
	Host         string   `json:"host"`
	Port         string   `json:"port"`
	User         string   `json:"user"`
	SSLMode      string   `json:"sslmode"`
	Version      string   `json:"version"`
	AuthRequired bool     `json:"auth_required,omitempty"`
	Databases    []string `json:"databases"`
}

func (lc localhostCandidate) toURL() string {
	u := &neturl.URL{
		Scheme: "postgres",
		Host:   fmt.Sprintf("%s:%s", lc.Host, lc.Port),
		Path:   "/" + lc.Database,
	}
	if lc.User != "" {
		if lc.Password != "" {
			u.User = neturl.UserPassword(lc.User, lc.Password)
		} else {
			u.User = neturl.User(lc.User)
		}
	}
	q := u.Query()
	sslMode := lc.SSLMode
	if sslMode == "" {
		sslMode = "disable"
	}
	q.Set("sslmode", sslMode)
	q.Set("connect_timeout", "2")
	u.RawQuery = q.Encode()
	return u.String()
}

func currentOSUsername() string {
	if u, err := user.Current(); err == nil && u != nil && u.Username != "" {
		// On Windows Username may include DOMAIN\user; keep the local segment.
		if idx := strings.LastIndex(u.Username, `\`); idx != -1 {
			return u.Username[idx+1:]
		}
		return u.Username
	}
	return os.Getenv("USER")
}

func isAllowedLocalhost(host string) bool {
	h := strings.ToLower(strings.TrimSpace(host))
	return h == "" || h == "localhost" || h == "127.0.0.1" || h == "::1"
}

func isTCPPortOpen(host, port string, timeout time.Duration) bool {
	addr := net.JoinHostPort(host, port)
	conn, err := net.DialTimeout("tcp", addr, timeout)
	if err != nil {
		return false
	}
	_ = conn.Close()
	return true
}

func buildLocalhostCandidates(host, port, reqUser, reqPass, reqDB, sslMode, osUser string) []localhostCandidate {
	if host == "" {
		host = "localhost"
	}
	if port == "" {
		port = "5432"
	}
	if sslMode == "" {
		sslMode = "disable"
	}

	raw := []localhostCandidate{}

	// 1. Honor explicit user/database hints first when provided.
	if reqUser != "" || reqDB != "" || reqPass != "" {
		u := reqUser
		if u == "" {
			if osUser != "" {
				u = osUser
			} else {
				u = "postgres"
			}
		}
		d := reqDB
		if d == "" {
			d = "postgres"
		}
		raw = append(raw, localhostCandidate{
			Host: host, Port: port, User: u, Password: reqPass, Database: d, SSLMode: sslMode,
		})
		// When password isn't supplied (e.g. clicking a discovered DB), also try common local passwords for that user.
		if reqPass == "" {
			raw = append(raw,
				localhostCandidate{Host: host, Port: port, User: u, Password: "postgres", Database: d, SSLMode: sslMode},
				localhostCandidate{Host: host, Port: port, User: u, Password: "password", Database: d, SSLMode: sslMode},
			)
			if u == "pgweb" {
				raw = append(raw, localhostCandidate{Host: host, Port: port, User: u, Password: "pgweb", Database: d, SSLMode: sslMode})
			}
		}
	}

	// 2. Common macOS Homebrew / Postgres.app defaults (OS user, no password).
	if osUser != "" && osUser != "postgres" {
		raw = append(raw,
			localhostCandidate{Host: host, Port: port, User: osUser, Database: "postgres", SSLMode: sslMode},
			localhostCandidate{Host: host, Port: port, User: osUser, Database: osUser, SSLMode: sslMode},
		)
	}

	// 3. Common local / Docker PostgreSQL defaults.
	raw = append(raw,
		localhostCandidate{Host: host, Port: port, User: "postgres", Database: "postgres", SSLMode: sslMode},
		localhostCandidate{Host: host, Port: port, User: "postgres", Password: "postgres", Database: "postgres", SSLMode: sslMode},
		localhostCandidate{Host: host, Port: port, User: "postgres", Password: "password", Database: "postgres", SSLMode: sslMode},
		localhostCandidate{Host: host, Port: port, User: "pgweb", Password: "pgweb", Database: "pgweb", SSLMode: sslMode},
	)

	// Deduplicate preserving order.
	seen := map[string]bool{}
	out := make([]localhostCandidate, 0, len(raw))
	for _, item := range raw {
		key := strings.Join([]string{item.Host, item.Port, item.User, item.Password, item.Database, item.SSLMode}, "|")
		if seen[key] {
			continue
		}
		seen[key] = true
		out = append(out, item)
	}
	return out
}

func isPostgresAuthError(err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, client.ErrAuthFailed) {
		return true
	}
	var pqErr *pq.Error
	if errors.As(err, &pqErr) {
		return true
	}
	lower := strings.ToLower(err.Error())
	return strings.Contains(lower, "password authentication failed") ||
		strings.Contains(lower, "no pg_hba.conf entry") ||
		(strings.Contains(lower, "role ") && strings.Contains(lower, "does not exist"))
}

func probeLocalhostInstance(host, port, reqUser, reqPass, reqDB, sslMode string) (*LocalhostInstance, error) {
	if !isTCPPortOpen(host, port, 250*time.Millisecond) {
		return nil, fmt.Errorf("PostgreSQL is not listening on %s:%s", host, port)
	}

	candidates := buildLocalhostCandidates(host, port, reqUser, reqPass, reqDB, sslMode, currentOSUsername())
	var lastErr error

	for _, cand := range candidates {
		formattedURL, err := connection.FormatURL(command.Options{
			URL:      cand.toURL(),
			Passfile: command.Opts.Passfile,
		})
		if err != nil {
			lastErr = err
			continue
		}

		cl, err := client.NewFromUrl(formattedURL, nil)
		if err != nil {
			lastErr = err
			continue
		}

		if err := cl.Test(); err != nil {
			cl.Close()
			lastErr = err
			continue
		}

		dbs, dbErr := cl.Databases()
		version := cl.ServerVersionInfo()
		cl.Close()

		if dbErr != nil {
			dbs = []string{cand.Database}
		}

		return &LocalhostInstance{
			Host:      cand.Host,
			Port:      cand.Port,
			User:      cand.User,
			SSLMode:   cand.SSLMode,
			Version:   version,
			Databases: dbs,
		}, nil
	}

	if isPostgresAuthError(lastErr) {
		return &LocalhostInstance{
			Host:         host,
			Port:         port,
			User:         reqUser,
			SSLMode:      sslMode,
			Version:      "PostgreSQL (Authentication required)",
			AuthRequired: true,
			Databases:    []string{},
		}, nil
	}
	if lastErr != nil {
		return nil, lastErr
	}
	return nil, fmt.Errorf("unable to authenticate to %s:%s", host, port)
}

// DiscoverLocalhost scans common local PostgreSQL ports concurrently and returns detected instances and databases.
func DiscoverLocalhost(c *gin.Context) {
	if command.Opts.BookmarksOnly {
		successResponse(c, gin.H{"instances": []LocalhostInstance{}})
		return
	}

	host := strings.TrimSpace(c.Query("host"))
	if !isAllowedLocalhost(host) {
		badRequest(c, errors.New("discovery is only allowed for localhost"))
		return
	}
	if host == "" {
		host = "localhost"
	}

	reqPort := strings.TrimSpace(c.Query("port"))
	reqUser := strings.TrimSpace(c.Query("user"))
	sslMode := strings.TrimSpace(c.Query("sslmode"))
	if sslMode == "" {
		sslMode = "disable"
	}

	portsToScan := []string{"5432", "5433", "5434", "5435", "5436"}
	if reqPort != "" {
		seen := map[string]bool{reqPort: true}
		merged := []string{reqPort}
		for _, p := range portsToScan {
			if !seen[p] {
				merged = append(merged, p)
			}
		}
		portsToScan = merged
	}

	results := make([]*LocalhostInstance, len(portsToScan))
	var wg sync.WaitGroup
	for i, p := range portsToScan {
		wg.Add(1)
		go func(idx int, port string) {
			defer wg.Done()
			inst, err := probeLocalhostInstance(host, port, reqUser, "", "", sslMode)
			if err == nil && inst != nil {
				results[idx] = inst
			}
		}(i, p)
	}
	wg.Wait()

	instances := make([]LocalhostInstance, 0, len(portsToScan))
	for _, inst := range results {
		if inst != nil {
			instances = append(instances, *inst)
		}
	}

	successResponse(c, gin.H{"instances": instances})
}

// ConnectLocalhost attempts to automatically connect to a local PostgreSQL instance
// by probing common local credentials and ~/.pgpass entries.
func ConnectLocalhost(c *gin.Context) {
	if command.Opts.LockSession {
		badRequest(c, errSessionLocked)
		return
	}
	if command.Opts.BookmarksOnly {
		badRequest(c, errNotPermitted)
		return
	}

	host := strings.TrimSpace(c.Request.FormValue("host"))
	if !isAllowedLocalhost(host) {
		badRequest(c, errors.New("auto-connect is only allowed for localhost"))
		return
	}
	if host == "" {
		host = "localhost"
	}

	port := strings.TrimSpace(c.Request.FormValue("port"))
	if port == "" {
		port = "5432"
	}
	reqUser := strings.TrimSpace(c.Request.FormValue("user"))
	reqPass := c.Request.FormValue("password")
	reqDB := strings.TrimSpace(c.Request.FormValue("db"))
	sslMode := strings.TrimSpace(c.Request.FormValue("sslmode"))
	if sslMode == "" {
		sslMode = "disable"
	}

	candidates := buildLocalhostCandidates(host, port, reqUser, reqPass, reqDB, sslMode, currentOSUsername())

	var lastErr error
	for _, cand := range candidates {
		formattedURL, err := connection.FormatURL(command.Options{
			URL:      cand.toURL(),
			Passfile: command.Opts.Passfile,
		})
		if err != nil {
			lastErr = err
			continue
		}

		cl, err := client.NewFromUrl(formattedURL, nil)
		if err != nil {
			lastErr = err
			continue
		}

		if err := cl.Test(); err != nil {
			cl.Close()
			lastErr = err
			// Stop immediately if nothing is listening on localhost:port.
			if errors.Is(err, client.ErrConnectionRefused) {
				badRequest(c, fmt.Errorf("PostgreSQL is not running on %s:%s (%v)", host, port, err))
				return
			}
			continue
		}

		info, err := cl.Info()
		if err == nil {
			err = setClient(c, cl)
		}
		if err != nil {
			cl.Close()
			badRequest(c, err)
			return
		}

		resp := info.Format()[0]
		resp["auto_connected"] = true
		resp["connected_host"] = cand.Host
		resp["connected_port"] = cand.Port
		resp["connected_user"] = cand.User
		successResponse(c, resp)
		return
	}

	if lastErr != nil {
		badRequest(c, fmt.Errorf("Unable to auto-connect to %s:%s: %v", host, port, lastErr))
		return
	}
	badRequest(c, fmt.Errorf("Unable to auto-connect to PostgreSQL on %s:%s", host, port))
}

// CreateLocalhostDatabase creates a new database on a local PostgreSQL instance before connecting.
func CreateLocalhostDatabase(c *gin.Context) {
	if command.Opts.LockSession {
		badRequest(c, errSessionLocked)
		return
	}
	if command.Opts.ReadOnly || command.Opts.BookmarksOnly {
		errorResponse(c, 403, errNotPermitted)
		return
	}

	host := strings.TrimSpace(c.Request.FormValue("host"))
	if !isAllowedLocalhost(host) {
		badRequest(c, errors.New("create database is only allowed on localhost"))
		return
	}
	if host == "" {
		host = "localhost"
	}

	port := strings.TrimSpace(c.Request.FormValue("port"))
	if port == "" {
		port = "5432"
	}
	reqUser := strings.TrimSpace(c.Request.FormValue("user"))
	reqPass := c.Request.FormValue("password")
	sslMode := strings.TrimSpace(c.Request.FormValue("sslmode"))
	if sslMode == "" {
		sslMode = "disable"
	}

	opts := client.CreateDatabaseOptions{
		Name:     c.Request.FormValue("name"),
		Owner:    c.Request.FormValue("owner"),
		Encoding: c.Request.FormValue("encoding"),
		Template: c.Request.FormValue("template"),
	}

	candidates := buildLocalhostCandidates(host, port, reqUser, reqPass, "postgres", sslMode, currentOSUsername())
	var lastErr error
	for _, cand := range candidates {
		formattedURL, err := connection.FormatURL(command.Options{
			URL:      cand.toURL(),
			Passfile: command.Opts.Passfile,
		})
		if err != nil {
			lastErr = err
			continue
		}

		cl, err := client.NewFromUrl(formattedURL, nil)
		if err != nil {
			lastErr = err
			continue
		}

		if err := cl.Test(); err != nil {
			cl.Close()
			lastErr = err
			if errors.Is(err, client.ErrConnectionRefused) {
				badRequest(c, fmt.Errorf("PostgreSQL is not running on %s:%s (%v)", host, port, err))
				return
			}
			continue
		}

		err = cl.CreateDatabase(opts)
		cl.Close()
		if err != nil {
			badRequest(c, err)
			return
		}

		successResponse(c, gin.H{
			"created":  true,
			"database": strings.TrimSpace(opts.Name),
			"host":     cand.Host,
			"port":     cand.Port,
			"user":     cand.User,
			"sslmode":  cand.SSLMode,
		})
		return
	}

	if lastErr != nil {
		badRequest(c, fmt.Errorf("Unable to connect to %s:%s: %v", host, port, lastErr))
		return
	}
	badRequest(c, fmt.Errorf("Unable to connect to PostgreSQL on %s:%s", host, port))
}
