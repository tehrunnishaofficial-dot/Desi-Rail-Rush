#!/bin/sh

################################################################################
# Gradle start up script for Desi Rail Rush (Android APK Build)
################################################################################

# Set default directory
APP_BASE_NAME=`basename "$0"`
APP_HOME="`pwd -P`"

# 1. Setup Android SDK path for GitHub Actions if not already set
if [ -z "$ANDROID_HOME" ] && [ -d "/usr/local/lib/android/sdk" ]; then
    export ANDROID_HOME="/usr/local/lib/android/sdk"
    export ANDROID_SDK_ROOT="/usr/local/lib/android/sdk"
fi
if [ -z "$ANDROID_HOME" ] && [ -d "$HOME/Android/Sdk" ]; then
    export ANDROID_HOME="$HOME/Android/Sdk"
    export ANDROID_SDK_ROOT="$HOME/Android/Sdk"
fi

# Auto-accept Android SDK licenses if running in CI
if [ -n "$ANDROID_HOME" ] && [ -d "$ANDROID_HOME" ]; then
    mkdir -p "$ANDROID_HOME/licenses" 2>/dev/null || true
    echo "24333f8a63b6825ea9c5514f83c2829b004d1fee" > "$ANDROID_HOME/licenses/android-sdk-license" 2>/dev/null || true
    echo "84831b9409646a918e30573bab4c9c91346d8abd" > "$ANDROID_HOME/licenses/android-sdk-preview-license" 2>/dev/null || true
    echo "d56f5187479451eabf01fb78af6dfcb131a6481e" >> "$ANDROID_HOME/licenses/android-sdk-license" 2>/dev/null || true
fi

# 2. Build web assets if needed and ensure app/src/main/assets is populated
if [ ! -f "dist/index.html" ] && command -v npm >/dev/null 2>&1; then
    echo "==> Building web assets with npm..."
    if [ ! -d "node_modules" ]; then
        npm install --legacy-peer-deps || true
    fi
    npm run build || true
fi

if [ -d "dist" ]; then
    mkdir -p app/src/main/assets
    cp -rf dist/* app/src/main/assets/ 2>/dev/null || true
fi

# 3. Locate Java
if [ -n "$JAVA_HOME" ] ; then
    if [ -x "$JAVA_HOME/jre/sh/java" ] ; then
        JAVACMD="$JAVA_HOME/jre/sh/java"
    else
        JAVACMD="$JAVA_HOME/bin/java"
    fi
    if [ ! -x "$JAVACMD" ] ; then
        JAVACMD="java"
    fi
else
    JAVACMD="java"
fi

# 4. Check if gradle wrapper jar exists, else auto-download Gradle 8.4 or use system gradle
CLASSPATH="$APP_HOME/gradle/wrapper/gradle-wrapper.jar"

if [ -f "$CLASSPATH" ]; then
    exec "$JAVACMD" "-Dorg.gradle.appname=$APP_BASE_NAME" -classpath "$CLASSPATH" org.gradle.wrapper.GradleWrapperMain "$@"
fi

# Fallback: if gradle is installed on system
if command -v gradle >/dev/null 2>&1; then
    exec gradle "$@"
fi

# Fallback: download Gradle 8.4 bin
GRADLE_DIR="$HOME/.gradle-dist/gradle-8.4"
if [ ! -x "$GRADLE_DIR/bin/gradle" ]; then
    echo "==> Downloading Gradle 8.4 binary..."
    mkdir -p "$HOME/.gradle-dist"
    ZIP="/tmp/gradle-8.4-bin.zip"
    if command -v curl >/dev/null 2>&1; then
        curl -sSL "https://services.gradle.org/distributions/gradle-8.4-bin.zip" -o "$ZIP"
    elif command -v wget >/dev/null 2>&1; then
        wget -q "https://services.gradle.org/distributions/gradle-8.4-bin.zip" -O "$ZIP"
    fi
    if [ -f "$ZIP" ]; then
        unzip -q -o "$ZIP" -d "$HOME/.gradle-dist"
        rm -f "$ZIP"
    fi
fi

if [ -x "$GRADLE_DIR/bin/gradle" ]; then
    exec "$GRADLE_DIR/bin/gradle" "$@"
fi

echo "ERROR: Unable to find or run Gradle." >&2
exit 1
