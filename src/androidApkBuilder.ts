import { ProjectFiles } from './templates';
import { sanitizeProjectFilesForHttps } from './httpsReady';
import { slugifyAppName, sanitizePackageIdSlug } from './buildEngine';
import { sanitizeAndroidPackageId } from './aiResponseParser';

export interface AndroidProjectGenerationOptions {
  files: ProjectFiles;
  appName?: string;
  packageId?: string;
  prompt?: string;
}

export interface AndroidNativeProjectResult {
  packageMap: Record<string, string>;
  appName: string;
  packageId: string;
  filename: string;
  fileCount: number;
  byteLength?: number;
}

function escapeJavaString(str: string): string {
  return String(str || '').replace(/["\\]/g, '\\$&');
}

export function buildAndroidNativeProjectMap(
  options: AndroidProjectGenerationOptions
): AndroidNativeProjectResult {
  const safeAppName = (options.appName || '').trim() || 'NexoraApp';
  const pkgSlug = slugifyAppName(safeAppName, 'nexora-android-app');
  const idSlug = sanitizePackageIdSlug(safeAppName);
  const resolvedPackageId =
    sanitizeAndroidPackageId(options.packageId) || `com.nexora.${idSlug}`;

  const packagePathSegments = resolvedPackageId.split('.').join('/');

  const normalizedSource = sanitizeProjectFilesForHttps(options.files, {
    appName: safeAppName,
  });

  const packageMap: Record<string, string> = {};
  const coreOrder = ['index.html', 'style.css', 'script.js', 'manifest.json'];

  for (const name of coreOrder) {
    const val = normalizedSource[name];
    if (typeof val === 'string' && val.trim()) {
      packageMap[`www/${name}`] = val;
    }
  }

  for (const [rawName, content] of Object.entries(normalizedSource)) {
    const clean = rawName.replace(/^\/+/, '').trim();
    if (!clean || packageMap[`www/${clean}`] !== undefined) continue;
    packageMap[`www/${clean}`] = content;
  }

  if (!packageMap['www/index.html']) {
    packageMap['www/index.html'] = [
      '<!DOCTYPE html>',
      '<html lang="en">',
      '<head>',
      '  <meta charset="UTF-8" />',
      '  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />',
      `  <title>${escapeJavaString(safeAppName)}</title>`,
      '  <link rel="stylesheet" href="./style.css" />',
      '  <link rel="manifest" href="./manifest.json" />',
      '</head>',
      '<body>',
      '  <script src="./script.js"></script>',
      '</body>',
      '</html>',
    ].join('\n');
  }
  if (!packageMap['www/style.css']) {
    packageMap['www/style.css'] = '/* Stylesheet */\nbody { margin: 0; font-family: system-ui, sans-serif; background: #060918; color: #f8fafc; }\n';
  }
  if (!packageMap['www/script.js']) {
    packageMap['www/script.js'] = '// Application logic\nconsole.log("Android WebView app initialized");\n';
  }
  if (!packageMap['www/manifest.json']) {
    packageMap['www/manifest.json'] = JSON.stringify(
      {
        name: safeAppName,
        short_name: safeAppName.slice(0, 24),
        start_url: './index.html',
        scope: './',
        display: 'standalone',
        background_color: '#060918',
        theme_color: '#2563eb',
      },
      null,
      2
    );
  }

  packageMap['capacitor.config.json'] = JSON.stringify(
    {
      appId: resolvedPackageId,
      appName: safeAppName,
      webDir: 'www',
      bundledWebRuntime: false,
      android: {
        allowMixedContent: true,
      },
    },
    null,
    2
  );

  packageMap['android/app/src/main/AndroidManifest.xml'] = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<manifest xmlns:android="http://schemas.android.com/apk/res/android"',
    `    package="${resolvedPackageId}">`,
    '',
    '    <uses-permission android:name="android.permission.INTERNET" />',
    '    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
    '',
    '    <application',
    '        android:allowBackup="true"',
    '        android:icon="@mipmap/ic_launcher"',
    '        android:label="@string/app_name"',
    '        android:roundIcon="@mipmap/ic_launcher_round"',
    '        android:supportsRtl="true"',
    '        android:theme="@style/AppTheme">',
    '',
    '        <activity',
    '            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode"',
    '            android:name=".MainActivity"',
    '            android:label="@string/app_name"',
    '            android:theme="@style/AppTheme.NoActionBar"',
    '            android:exported="true">',
    '            <intent-filter>',
    '                <action android:name="android.intent.action.MAIN" />',
    '                <category android:name="android.intent.category.LAUNCHER" />',
    '            </intent-filter>',
    '        </activity>',
    '    </application>',
    '</manifest>',
  ].join('\n');

  packageMap[`android/app/src/main/java/${packagePathSegments}/MainActivity.java`] = [
    `package ${resolvedPackageId};`,
    '',
    'import com.getcapacitor.BridgeActivity;',
    '',
    'public class MainActivity extends BridgeActivity {}',
    '',
  ].join('\n');

  packageMap['android/app/src/main/res/values/strings.xml'] = [
    '<resources>',
    `    <string name="app_name">${escapeJavaString(safeAppName)}</string>`,
    '    <string name="title_activity_main">MainActivity</string>',
    '    <string name="package_name">' + resolvedPackageId + '</string>',
    '    <string name="custom_url_scheme">' + resolvedPackageId + '</string>',
    '</resources>',
  ].join('\n');

  packageMap['android/app/build.gradle'] = [
    'apply plugin: \'com.android.application\'',
    '',
    'android {',
    '    namespace "' + resolvedPackageId + '"',
    '    compileSdkVersion 34',
    '    defaultConfig {',
    '        applicationId "' + resolvedPackageId + '"',
    '        minSdkVersion 22',
    '        targetSdkVersion 34',
    '        versionCode 1',
    '        versionName "1.0"',
    '        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"',
    '    }',
    '    buildTypes {',
    '        release {',
    '            minifyEnabled false',
    '            proguardFiles getDefaultProguardFile(\'proguard-android.txt\'), \'proguard-rules.pro\'',
    '        }',
    '    }',
    '}',
    '',
    'dependencies {',
    '    implementation fileTree(include: [\'*.jar\'], dir: \'libs\')',
    '    implementation "androidx.appcompat:appcompat:1.6.1"',
    '    implementation project(\':capacitor-android\')',
    '    testImplementation "junit:junit:4.13.2"',
    '    androidTestImplementation "androidx.test.ext:junit:1.1.5"',
    '    androidTestImplementation "androidx.test.espresso:espresso-core:3.5.1"',
    '}',
  ].join('\n');

  packageMap['android/build.gradle'] = [
    'buildscript {',
    '    repositories {',
    '        google()',
    '        mavenCentral()',
    '    }',
    '    dependencies {',
    '        classpath \'com.android.tools.build:gradle:8.1.1\'',
    '    }',
    '}',
    '',
    'allprojects {',
    '    repositories {',
    '        google()',
    '        mavenCentral()',
    '    }',
    '}',
    '',
    'task clean(type: Delete) {',
    '    delete rootProject.buildDir',
    '}',
  ].join('\n');

  packageMap['android/settings.gradle'] = [
    'include \':app\'',
    'include \':capacitor-android\'',
    'project(\':capacitor-android\').projectDir = new File(\'../node_modules/@capacitor/android/capacitor\')',
  ].join('\n');

  packageMap['build-apk.sh'] = [
    '#!/usr/bin/env bash',
    '# NEXORA On-Device Termux / Local Gradle APK Build Script',
    'set -e',
    'echo "=== Building Android APK for ' + escapeJavaString(safeAppName) + ' ==="',
    'if ! command -v gradle &> /dev/null && [ ! -f "./android/gradlew" ]; then',
    '  echo "Installing npm dependencies & initializing Capacitor Android..."',
    '  npm install',
    '  npx cap add android',
    '  npx cap sync android',
    'fi',
    'echo "Compiling debug APK via Gradle..."',
    'cd android',
    'if [ -f "./gradlew" ]; then',
    '  chmod +x ./gradlew',
    '  ./gradlew assembleDebug',
    'else',
    '  gradle assembleDebug',
    'fi',
    'echo "=== APK Build Complete! ==="',
    'echo "Your APK is located at: android/app/build/outputs/apk/debug/app-debug.apk"',
  ].join('\n');

  packageMap['package.json'] = JSON.stringify(
    {
      name: pkgSlug,
      version: '1.0.0',
      private: true,
      description: `${safeAppName} (${resolvedPackageId}) Android APK project generated by NEXORA`,
      scripts: {
        'cap:add': 'npx cap add android',
        'cap:sync': 'npx cap sync android',
        'build:apk': 'cd android && ./gradlew assembleDebug',
      },
      dependencies: {
        '@capacitor/core': '^6.1.2',
      },
      devDependencies: {
        '@capacitor/cli': '^6.1.2',
        '@capacitor/android': '^6.1.2',
      },
    },
    null,
    2
  );

  packageMap['.gitignore'] = ['node_modules/', 'android/.gradle/', 'android/app/build/', '*.apk', '.DS_Store'].join('\n') + '\n';

  packageMap['README-Android-APK.md'] = [
    `# ${safeAppName} — Android APK Build Guide`,
    '',
    `- **App Name:** \`${safeAppName}\``,
    `- **Package ID:** \`${resolvedPackageId}\``,
    '- **Build Tool:** Capacitor + Gradle (On-Device CodeAssist / AIDE / Termux or Android Studio)',
    '',
    '## How to Build APK Directly on Your Android Phone (No Computer or GitHub Required)',
    '',
    'You can compile this project into a real `.apk` directly on your Android phone using popular mobile IDEs without relying on GitHub or online servers:',
    '',
    '### Method 1: CodeAssist (Recommended Mobile IDE)',
    '1. Download and install **CodeAssist** from the Play Store or F-Droid on your Android phone.',
    '2. Extract the downloaded `.zip` archive using your phone file manager.',
    '3. Open CodeAssist and select **Open Project** -> Choose the extracted folder.',
    '4. CodeAssist will automatically detect `build.gradle` and the Android structure. Tap the **Build / Run** button to compile and install your `.apk` directly.',
    '',
    '### Method 2: Termux (Command Line on Android)',
    '1. Install **Termux** and **Termux:API** on your Android phone.',
    '2. Extract the project ZIP to your phone storage (e.g., `/sdcard/Download/`).',
    '3. Open Termux and run:',
    '   ```bash',
    '   pkg update && pkg install nodejs openjdk-17 gradle -y',
    '   cd /sdcard/Download/' + pkgSlug,
    '   bash build-apk.sh',
    '   ```',
    '4. Find your compiled APK at: `android/app/build/outputs/apk/debug/app-debug.apk`.',
    '',
    '### Method 3: Android Studio (Desktop)',
    '1. Open this extracted folder in Android Studio.',
    '2. Run `npm install && npx cap sync android` if needed.',
    '3. Go to **Build -> Build Bundle(s) / APK(s) -> Build APK(s)**.',
    '',
  ].join('\n');

  return {
    packageMap,
    appName: safeAppName,
    packageId: resolvedPackageId,
    filename: `${pkgSlug}-android-apk-project.zip`,
    fileCount: Object.keys(packageMap).length,
  };
}
