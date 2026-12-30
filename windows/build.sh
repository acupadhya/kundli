#!/bin/bash
# Builds the Windows app with the C# compiler that comes with Windows: private/LokaYantra.exe, one file.
#   WEBVIEW2=<folder> bash windows/build.sh
# The folder holds Microsoft's WebView2 files for .NET Framework, x64: Microsoft.Web.WebView2.Core.dll,
# Microsoft.Web.WebView2.WinForms.dll and WebView2Loader.dll, from the Microsoft.Web.WebView2 NuGet package.
set -euo pipefail
cd "$(dirname "$0")/.."
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
cp "$WEBVIEW2"/{Microsoft.Web.WebView2.Core,Microsoft.Web.WebView2.WinForms,WebView2Loader}.dll "$WORK/"
python - "$(cygpath -m "$WORK")" <<'E'
import sys
from PIL import Image
for theme in 'sky amber midnight knight white cream'.split():
    image = Image.open('android/res/drawable-nodpi/' + ('icon.png' if theme == 'sky' else f'icon_{theme}.png'))
    image.convert('RGBA').save(f'{sys.argv[1]}/{theme}.ico', sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])
E
ICONS=(); for t in sky amber midnight knight white cream; do ICONS+=("/res:$(cygpath -w "$WORK")\\$t.ico,$t.ico"); done
mkdir -p private
W=$(cygpath -w "$WORK")
MSYS_NO_PATHCONV=1 /c/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe /nologo /target:winexe /platform:x64 /optimize+ \
  "/out:private\\LokaYantra.exe" "/win32icon:$W\\sky.ico" '/win32manifest:windows\app.manifest' \
  "/r:$W\\Microsoft.Web.WebView2.Core.dll" "/r:$W\\Microsoft.Web.WebView2.WinForms.dll" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Core.dll /r:Microsoft.CSharp.dll "${ICONS[@]}" \
  "/res:$W\\Microsoft.Web.WebView2.Core.dll,Microsoft.Web.WebView2.Core.dll" "/res:$W\\Microsoft.Web.WebView2.WinForms.dll,Microsoft.Web.WebView2.WinForms.dll" \
  "/res:$W\\WebView2Loader.dll,WebView2Loader.dll" 'windows\App.cs'
ls -l "private/LokaYantra.exe"
