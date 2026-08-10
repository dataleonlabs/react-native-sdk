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

- React Native **>= 0.68**
- React **>= 17**
- Android SDK **>= 21** (Android 5.0)
- iOS **>= 13** (if supporting iOS)

---

## Installation

```bash
npm install @dataleon/react-native-sdk@2.0.0-beta
```

All required dependencies are included in the SDK.

If you want to pin this release explicitly in package.json:

```json
{
  "dependencies": {
    "@dataleon/react-native-sdk": "2.0.0-beta"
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

### Authentication contract

- The SDK expects sessionId + token.
- The SDK does not fetch a token from the frontend anymore.
- Your backend must generate or retrieve the token, then return it to the host app before the SDK starts.

### Chained custom documents

- Chained custom documents now open a dedicated page before camera/upload.
- The SDK reuses the current country when possible and skips the country step for world-only or single-country custom documents.
- Uploads are stored by document so a chained document no longer overwrites the previous one.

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

For Expo projects, install `expo-camera` alongside the SDK:

```bash
npx expo install expo-camera
```

The SDK will automatically detect `expo-camera` and use it. No additional configuration is needed.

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
