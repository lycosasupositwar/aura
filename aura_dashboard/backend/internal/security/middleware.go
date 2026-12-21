package security

import (
	"net"
	"net/http"
	"net/url"
	"strings"
)

const supervisorIngressIP = "172.30.32.2"

// SecurityHeaders applies strict OWASP HTTP security headers to every response.
// frame-ancestors 'self' keeps Home Assistant Ingress iframe rendering intact.
func SecurityHeaders(next http.Handler) http.Handler {
	const csp = "default-src 'self'; " +
		"script-src 'self'; " +
		"style-src 'self' 'unsafe-inline'; " +
		"img-src 'self' data: https:; " +
		"connect-src 'self' ws: wss:; " +
		"frame-ancestors 'self'; " +
		"object-src 'none'; " +
		"base-uri 'self';"

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", csp)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()")
		h.Set("X-XSS-Protection", "0")
		next.ServeHTTP(w, r)
	})
}

// RequireIngressOrDemo enforces Home Assistant Ingress provenance and basic CSRF
// Origin validation for sensitive API endpoints when not running in demo mode.
func RequireIngressOrDemo(demoMode bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// CSRF guard: if Origin header is present, its host must match r.Host
			// or the trusted X-Forwarded-Host when proxied by Home Assistant Ingress.
			if origin := strings.TrimSpace(r.Header.Get("Origin")); origin != "" {
				if !isAllowedOrigin(origin, r) {
					http.Error(w, `{"error":"forbidden origin"}`, http.StatusForbidden)
					return
				}
			}

			if !demoMode {
				remoteIP := extractRemoteIP(r.RemoteAddr)
				ingressPath := strings.TrimSpace(r.Header.Get("X-Ingress-Path"))

				if !isAllowedRemoteIP(remoteIP) || ingressPath == "" {
					http.Error(w, `{"error":"ingress authentication required"}`, http.StatusForbidden)
					return
				}
			}

			next.ServeHTTP(w, r)
		})
	}
}

// CheckWSOrigin validates incoming WebSocket Upgrade requests against CSRF hijacking.
func CheckWSOrigin(r *http.Request) bool {
	origin := strings.TrimSpace(r.Header.Get("Origin"))
	if origin == "" {
		return r.Host != ""
	}
	return isAllowedOrigin(origin, r)
}

func isAllowedOrigin(origin string, r *http.Request) bool {
	if sameHostOrigin(origin, r.Host) {
		return true
	}
	// Behind Nabu Casa, reverse proxy, or HA Companion App, Supervisor forwards
	// the browser's host in X-Forwarded-Host while r.Host may be the container IP.
	if isAllowedRemoteIP(extractRemoteIP(r.RemoteAddr)) {
		if xfh := strings.TrimSpace(r.Header.Get("X-Forwarded-Host")); xfh != "" {
			firstHost := strings.TrimSpace(strings.SplitN(xfh, ",", 2)[0])
			if firstHost != "" && sameHostOrigin(origin, firstHost) {
				return true
			}
		}
	}
	return false
}

func sameHostOrigin(origin, host string) bool {
	u, err := url.Parse(origin)
	if err != nil {
		return false
	}
	if u.Scheme != "http" && u.Scheme != "https" {
		return false
	}
	return strings.EqualFold(u.Host, host)
}

func extractRemoteIP(remoteAddr string) net.IP {
	host, _, err := net.SplitHostPort(remoteAddr)
	if err != nil {
		host = remoteAddr
	}
	return net.ParseIP(strings.TrimSpace(host))
}

func isAllowedRemoteIP(ip net.IP) bool {
	if ip == nil {
		return false
	}
	if ip.IsLoopback() {
		return true
	}
	ingress := net.ParseIP(supervisorIngressIP)
	return ingress != nil && ip.Equal(ingress)
}
