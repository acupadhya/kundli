#!/bin/bash
# Builds the Android app with the SDK's own tools, without Gradle.
#   ANDROID_HOME=/d/Android/Sdk bash android/build.sh         private/my-kundli.apk, signed for release
#   ANDROID_HOME=/d/Android/Sdk bash android/build.sh test    a separate debuggable app beside it
# Raise CODE for each release. Keep private/android.jks: updates must be signed with it.
set -euo pipefail
cd "$(dirname "$0")/.."
CODE=18
ID=io.github.acupadhya.kundli; OUT=private/my-kundli.apk; EXTRA=()
if [ "${1:-}" = test ]; then ID=$ID.test; OUT=private/my-kundli-test.apk; EXTRA=(--debug-mode); fi
TOOLS="$ANDROID_HOME/build-tools/36.0.0"; JAR="$ANDROID_HOME/platforms/android-37.0/android.jar"
WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
W=$(cygpath -m "$WORK" 2>/dev/null || echo "$WORK"); JAR=$(cygpath -m "$JAR" 2>/dev/null || echo "$JAR")
java_tool() { local jar=$1; shift; java -cp "$(cygpath -m "$TOOLS" 2>/dev/null || echo "$TOOLS")/lib/$jar" "$@"; }

mkdir -p private "$WORK/classes"
if [ ! -f private/android.jks ]; then
  openssl rand -hex 24 > private/android.pass
  keytool -genkeypair -keystore private/android.jks -storepass:file private/android.pass -alias kundli -keyalg RSA -keysize 3072 -validity 20000 -dname "CN=My Kundli" 2>/dev/null
fi
sed "s/\${id}/$ID/" android/AndroidManifest.xml > "$WORK/AndroidManifest.xml"
"$TOOLS/aapt2" compile --dir android/res -o "$W/res.zip"
"$TOOLS/aapt2" link -o "$W/app.apk" -I "$JAR" --manifest "$W/AndroidManifest.xml" --rename-manifest-package "$ID" \
  --min-sdk-version 26 --target-sdk-version 34 --version-code $CODE --version-name $CODE --java "$W/gen" --custom-package io.github.acupadhya.kundli "${EXTRA[@]}" "$W/res.zip"
# shortcut: target 34, because 35 draws under the system bars; raise it once the page handles those insets.
javac --release 17 -Xlint:-options -nowarn -cp "$JAR" -d "$W/classes" "$W"/gen/io/github/acupadhya/kundli/R.java android/src/io/github/acupadhya/kundli/*.java 2> "$WORK/javac.txt" || { cat "$WORK/javac.txt"; exit 1; }
java_tool d8.jar com.android.tools.r8.D8 --release --min-api 26 --lib "$JAR" --output "$W" $(cd "$WORK" && find classes -name '*.class' | sed "s|^|$W/|")
(cd "$WORK" && jar uf app.apk classes.dex)
"$TOOLS/zipalign" -f 4 "$W/app.apk" "$W/aligned.apk"
java_tool apksigner.jar com.android.apksigner.ApkSignerTool sign --ks private/android.jks --ks-pass file:private/android.pass --out "$OUT" "$W/aligned.apk"
java_tool apksigner.jar com.android.apksigner.ApkSignerTool verify "$OUT"
ls -l "$OUT"
