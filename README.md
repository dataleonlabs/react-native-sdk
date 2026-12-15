# @dataleon/react-native-sdk

Native React Native SDK to integrate Dataleon identity verification (KYC) into your application.

The SDK provides a complete document capture and selfie flow with automatic camera detection, visual guides, and image upload to the Dataleon API.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [Android Setup](#android-setup)
4. [iOS Setup](#ios-setup)
5. [Quick Start](#quick-start)
6. [Modal Usage](#modal-usage)
7. [API Reference](#api-reference)
8. [Handling Results](#handling-results)
9. [Expo Projects](#expo-projects)
10. [Troubleshooting](#troubleshooting)

---

## Prerequisites

- React Native **>= 0.79** (required by `@react-native-documents/picker`)
- React **>= 17**
- Android SDK **>= 21** (Android 5.0)
- iOS **>= 13** (if supporting iOS)

---

## Installation

```bash
npm install @dataleon/react-native-sdk@2.0.1
```

All required dependencies are included in the SDK.

If you want to pin this release explicitly in package.json:

```json
{
  "dependencies": {
    "@dataleon/react-native-sdk": "2.0.1"
  }
}
```

> **Expo?** If your project uses Expo, the SDK automatically detects `expo-camera` and uses it. See the [Expo Projects](#expo-projects) section.

---

## Android Setup

### Step 1 — Permissions in AndroidManifest.xml

In `android/app/src/main/AndroidManifest.xml`, add above `<application>`:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.INTERNET" />
```

### Step 2 — Animated GIF Support

The SDK uses animated GIFs in the camera permission screen. Bare React Native does not support them by default.

In `android/app/build.gradle`, add to the `dependencies` block:

```gradle
dependencies {
    // ... your existing dependencies

    // Animated GIF support (required by the Dataleon SDK)
    implementation("com.facebook.fresco:animated-gif:3.6.0")
}
```

### Step 3 — Sync the project

```bash
cd android && ./gradlew clean
```

---

## iOS Setup

### Step 1 — Permissions in Info.plist

In `ios/YourApp/Info.plist`, add:

```xml
<key>NSCameraUsageDescription</key>
<string>Camera access is required for identity verification</string>
```

### Step 2 — Install pods

```bash
cd ios && pod install
```

---

## Quick Start

### Step 1 — Create the configuration

```jsx
import { DataleonConfig } from '@dataleon/react-native-sdk';

const config = new DataleonConfig({
  sessionId: 'YOUR_SESSION_ID',   // provided by the Dataleon API
  token: 'YOUR_BACKEND_TOKEN',    // generated or retrieved by your backend
});
```

The SDK no longer generates a token on the frontend. Your host app must first call your backend, retrieve the Dataleon token there, then pass sessionId + token to the SDK.

### Step 2 — Display the verification flow

```jsx
import React, { useState } from 'react';
import { View, Button, Alert } from 'react-native';
import {
  DataleonConfig,
  DataleonStatus,
  DataleonFlowScreen,
} from '@dataleon/react-native-sdk';

export default function App() {
  const [showFlow, setShowFlow] = useState(false);

  const config = new DataleonConfig({
    sessionId: 'YOUR_SESSION_ID',
    token: 'YOUR_BACKEND_TOKEN',
  });

  const handleResult = (result) => {
    setShowFlow(false);

    switch (result.status) {
      case DataleonStatus.finished:
        Alert.alert('Success', 'Verification completed');
        break;
      case DataleonStatus.canceled:
        Alert.alert('Canceled', 'Verification canceled by user');
        break;
      case DataleonStatus.failed:
        Alert.alert('Failed', result.error ?? 'Verification failed');
        break;
      case DataleonStatus.error:
        Alert.alert('Error', result.error ?? 'An error occurred');
        break;
    }
  };

  if (showFlow) {
    return (
      <DataleonFlowScreen
        config={config}
        onResult={handleResult}
        onClose={() => setShowFlow(false)}
      />
    );
  }

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Button title="Start verification" onPress={() => setShowFlow(true)} />
    </View>
  );
}
```

> The SDK automatically handles camera permissions, document type selection, front/back capture, selfie, and chained custom documents when enabled in the Dataleon configuration.

---

## Modal Usage

To display the flow inside a React Native Modal:

```jsx
import React, { useState } from 'react';
import { View, Button, Modal } from 'react-native';
import {
  DataleonConfig,
  DataleonStatus,
  DataleonFlowScreen,
} from '@dataleon/react-native-sdk';

export default function App() {
  const [visible, setVisible] = useState(false);

  const config = new DataleonConfig({
    sessionId: 'YOUR_SESSION_ID',
    token: 'YOUR_BACKEND_TOKEN',
  });

  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
      <Button title="Verify my identity" onPress={() => setVisible(true)} />

      <Modal visible={visible} animationType="slide">
        <DataleonFlowScreen
          config={config}
          onResult={(result) => {
            console.log('Result:', result.status);
            setVisible(false);
          }}
          onClose={() => setVisible(false)}
        />
      </Modal>
    </View>
  );
}
```

---

## API Reference

### `DataleonConfig`

| Parameter   | Type     | Required | Description                              |
|-------------|----------|----------|------------------------------------------|
| `sessionId` | `string` | ✅       | Session ID provided by the Dataleon API  |
| `token`     | `string` | ✅       | Dataleon token generated or retrieved by your backend |
| `captureFrameIntervalMs` | `number` | | Minimum delay between two images sent to the real-time analysis (default `400`) |
| `captureMaxAttempts` | `number` | | Maximum images sent for one capture step — front, back or selfie (default `300`) |
| `captureTimeoutMs` | `number` | | Maximum duration of **each** camera step (front, back, selfie), in ms (default `120000`, 2 min) |
| `initialLanguage` | `string` | | Language used until the workspace configuration is loaded (default `fr`). ISO-639-1 or ISO-639-3 codes are accepted (`fra` → `fr`) |
| `customerAssetsBucket` | `string` | | Bucket holding the workspace assets (custom fonts, camera activation image), read through signed GET URLs (default `yap-assets-customer`) |
| `accountTenant` | `string` | | Sent as `X-Account-Tenant` on API calls |
| `apiBaseUrl` | `string` | | Override of the API base URL (HTTPS only). Leave it out in production |
| `pinnedCertificates` | `string[]` | | Optional certificate pinning |
| `appVersion` | `string` | | Sent as `X-App-Version` (default `2.0.1`) |

During capture, the SDK takes silent snapshots of the camera stream (`takeSnapshot` with react-native-vision-camera; `takePictureAsync({ shutterSound: false })` with expo-camera) and sends them one at a time until the document is accepted. The `captureTimeoutMs` delay starts when the step's camera is ready and restarts for every step (front accepted → 2 minutes for the back, etc.), on **Try again** and on **Retake**; time spent outside the camera (confirmation screen, other screens) does not count. When it expires, image sending and API calls stop at once, even with an analysis in flight, and the screen shows a step-specific message, e.g. "The time allowed to capture the front of your document has expired. Make sure it is well lit and fully visible within the frame, then restart the capture." The server closes a step after 300 images or 6 minutes anyway. For a short, repeatable check (e.g. before each ride), lower the limits:

```js
const config = new DataleonConfig({
  sessionId, token,
  captureMaxAttempts: 60,
  captureTimeoutMs: 45000,
});
```

### Authentication contract

- The SDK expects sessionId + token.
- The SDK does not fetch a token from the frontend anymore.
- Your backend must generate or retrieve the token, then return it to the host app before the SDK starts.

### Chained custom documents

- Chained custom documents now open a dedicated page before camera/upload.
- The SDK reuses the current country when possible and skips the country step for world-only or single-country custom documents.
- Uploads are stored by document so a chained document no longer overwrites the previous one.
- Files are picked with `@react-native-documents/picker` (images and PDF). `expo-document-picker` is used in Expo projects, and the deprecated `react-native-document-picker` is still supported when it is the only one installed.
- A chained document file is sent to `/verifications/other-documents` only (headers `X-Session-ID`, `X-Custom-Document`); a refused check blocks the step with its error message.
- Leaving the chained intro or upload page (back) exits the chained flow.

### Workspace configuration honoured by the SDK

The flow mirrors the Flutter SDK (2.0.13) and the webview:

- **Loading screen**: a spinner while `/config/chart` is fetched, then the workspace logo, a progress bar in the principal color and the steps *content → request → theme → ready*.
- **White label**: `hideDataleonBranding` (advanced design, dashboard or chart configuration) hides the Dataleon mentions on the loading and welcome screens.
- **Custom fonts**: `customFontEnabled` + `fontTinyKey` / `fontNormalKey` / `fontBoldKey`, loaded with `expo-font` when available (families `DataleonCustom-Light`, `DataleonCustom`, `DataleonCustom-Bold`).
- **Texts**: `intro_title`, `intro_preambule`, `intro_terms`, `documentType_title`, `documentType_description`, `intro_custom_document(_cta)`, `outro_title`, `outro_description`, `chainedDocument_outro_*`.
- **Camera activation image**: `cameraActivationImageKey` (direct `https://` URL or object of `customerAssetsBucket`).
- **Header**: logo, optional progress bar (`progressBarEnabled`, `progressBarCurrent`, `progressBarTotal`), back and close buttons.
- **Optional documents** (`required: false`) can be skipped; custom documents whose `conditionStatus` is `false` are not shown.
- **Validation errors** returned by the capture API (personal data, document, liveness…) are shown in a bottom sheet with a **Retake** button.
- No automatic redirection at the end of the flow: the host app takes over in `onResult` / `onClose`.

### `DataleonFlowScreen`

Main SDK component. Displays the full verification flow.

| Prop              | Type                     | Required | Description                                         |
|-------------------|--------------------------|----------|-----------------------------------------------------|
| `config`          | `DataleonConfig`         | ✅       | Session configuration                               |
| `onResult`        | `function`               | ❌       | Callback called with the verification result        |
| `onClose`         | `function`               | ❌       | Callback called when the user closes the flow       |
| `CameraComponent` | `Component`              | ❌       | Custom camera component (auto-detected by default)  |
| `controller`      | `DataleonFlowController` | ❌       | External controller for advanced control            |
| `stepBuilders`    | `object`                 | ❌       | Custom builders for flow steps                      |

### `DataleonStatus`

Status constants returned in `onResult`:

| Constant                   | Value         | Description                       |
|----------------------------|---------------|-----------------------------------|
| `DataleonStatus.idle`      | `"IDLE"`      | Idle                              |
| `DataleonStatus.started`   | `"STARTED"`   | Flow started                      |
| `DataleonStatus.finished`  | `"FINISHED"`  | Verification completed            |
| `DataleonStatus.canceled`  | `"CANCELED"`  | Canceled by user                  |
| `DataleonStatus.failed`    | `"FAILED"`    | Verification failed               |
| `DataleonStatus.error`     | `"ERROR"`     | Technical error                   |
| `DataleonStatus.aborted`   | `"ABORTED"`   | Flow aborted                      |

---

### Capture errors

When the real-time capture stops without success, the user sees a message with a **Try again** button, and `onResult` receives `DataleonStatus.error` with one of these codes in `result.error`. The flow stays open: if the user tries again and it fails again, the error is reported again.

| Code | Cause |
|---|---|
| `capture_timeout` | `captureTimeoutMs` (2 min by default) elapsed on a camera step without an accepted image |
| `capture_max_attempts` | `captureMaxAttempts` images sent without success |
| `capture_too_many_attempts` | the server closed the step (300 images or 6 minutes) |
| `capture_api_error` | the API answered `status: "error"` (invalid request, token refused, server failure): immediate stop, no retry |
| `capture_network_error` | 3 network or HTTP errors in a row (HTTP answer without a `status: "error"` body) |

A rejected image (`ko`: no card, blurry, out of the frame…) is not an error: its message guides the user and the capture continues.

The API always answers one of four statuses: `pending` (good image, verification in progress), `ok` (step validated), `ko` (image rejected, keep going) or `error` (stop). An empty, missing or unknown status is read as `pending`: the capture keeps going, bounded by `captureTimeoutMs` and `captureMaxAttempts`.

---

## Handling Results

The `onResult` callback receives an object with:

```js
{
  status: 'FINISHED' | 'CANCELED' | 'FAILED' | 'ERROR' | 'ABORTED',
  error: string | undefined,  // error message if applicable
}
```

Full example:

```js
const handleResult = (result) => {
  switch (result.status) {
    case DataleonStatus.finished:
      // Verification successful — redirect the user
      break;
    case DataleonStatus.canceled:
      // User canceled — offer to retry
      break;
    case DataleonStatus.failed:
      // Document rejected — show the error message
      console.warn('Failed:', result.error);
      break;
    case DataleonStatus.error:
      // Technical error — retry later
      console.error('Error:', result.error);
      break;
  }
};
```

---

## Expo Projects

For Expo projects, install the native modules used by the SDK alongside it:

```bash
npx expo install expo-camera expo-document-picker expo-font react-native-svg react-native-safe-area-context
```

The SDK automatically detects `expo-camera` (capture), `expo-document-picker` (chained document upload) and `expo-font` (workspace custom fonts). No additional configuration is needed. See `example-expo` (Expo SDK 58, React Native 0.88) and `example-bare` (React Native 0.89).

> **Note:** The SDK works in Expo Go with `expo-camera`. For projects with a dev-client, `react-native-vision-camera` will be used.

---

## Troubleshooting

### GIFs are not animated (Android bare RN)

Add Fresco support in `android/app/build.gradle`:

```gradle
implementation("com.facebook.fresco:animated-gif:3.6.0")
```

### Camera is not working

1. Make sure the `CAMERA` permission is in your `AndroidManifest.xml`
2. For bare RN, ensure `react-native-vision-camera` is installed and linked
3. For Expo, ensure `expo-camera` is installed

### Captured image is mirrored (front camera)

The SDK automatically handles mirroring for the front camera (selfie). If you use a custom camera component via the `CameraComponent` prop, make sure to support the `mirror` option in your `takePictureAsync` method.

### "Module not found" error for expo-camera

This is expected in bare React Native — the SDK detects that `expo-camera` is not available and falls back to `react-native-vision-camera`. No action needed.
