#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GENERATOR_DIR="$SCRIPT_DIR/generator"
FIXTURES_DIR="$SCRIPT_DIR/fixtures"

# --- Install .NET SDK if missing ---
if ! command -v dotnet &>/dev/null; then
  DOTNET_DIR="$HOME/.dotnet"
  if [ ! -x "$DOTNET_DIR/dotnet" ]; then
    echo "Installing .NET 9.0 SDK..."
    curl -sSL https://dot.net/v1/dotnet-install.sh -o /tmp/dotnet-install.sh
    chmod +x /tmp/dotnet-install.sh
    /tmp/dotnet-install.sh --channel 9.0 --install-dir "$DOTNET_DIR"
  fi
  export PATH="$DOTNET_DIR:$PATH"
fi

echo "dotnet version: $(dotnet --version)"

# --- Build and run generator ---
echo "Building fixture generator..."
dotnet build "$GENERATOR_DIR/FixtureGenerator.csproj" -c Release --nologo -v q

echo "Running fixture generator..."
dotnet run --project "$GENERATOR_DIR/FixtureGenerator.csproj" -c Release --no-build

# --- Report sizes ---
echo ""
echo "Generated fixtures:"
for f in "$FIXTURES_DIR"/*.json; do
  name=$(basename "$f")
  count=$(grep -c '"id"' "$f" || true)
  size=$(wc -c < "$f" | tr -d ' ')
  echo "  $name: $count cases, ${size} bytes"
done
