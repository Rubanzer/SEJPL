#!/bin/sh
# Assembles ../index.html from the page pieces in this folder, in order.
set -e
cd "$(dirname "$0")"
{ sed -n 1,18p v3_pages.js; cat v4_nav.js; sed -n 38,185p v3_pages.js; cat v4_new.js; sed -n '186,$p' v3_pages.js; } > /tmp/pages_all.js
cat v3_head.html v3_core.js dsets.js v3_ex.js compute.js charts.js drawer.js /tmp/pages_all.js chat.js > ../index.html
printf '\n}\n</script>\n</body>\n</html>\n' >> ../index.html
