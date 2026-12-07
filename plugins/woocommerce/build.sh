#!/usr/bin/env bash
# Builds paylab-for-woocommerce.zip, ready for Plugins, Add New, Upload Plugin.
set -euo pipefail
cd "$(dirname "$0")"
for f in $(find paylab-for-woocommerce -name '*.php'); do php -l "$f" >/dev/null; done
rm -f paylab-for-woocommerce.zip
zip -rq paylab-for-woocommerce.zip paylab-for-woocommerce -x '*.DS_Store'
echo "Built $(pwd)/paylab-for-woocommerce.zip"
