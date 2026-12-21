package web

import "embed"

// DistFS embeds the compiled React frontend generated in web/dist.
//go:embed all:dist
var DistFS embed.FS
