# Hawcx Authentication SDK

A lightweight, framework-free JavaScript SDK for implementing secure authentication flows with device fingerprinting, MFA, and zero-knowledge proofs.

## 🚀 Quick Start

### 1. Configure the SDK

Edit `SDK/config.js` with your Hawcx API settings:

```javascript
export const config = {
  apiBase: "http://localhost:8000",
  relyingParty: "http://localhost:8000",
  projectId: "Project0",
  apiKey: "",
  defaultHeaders: {}
};
```

### 2. Run the Demo

Start a local web server:

```bash
npm run serve
```

Then open your browser to:
```
http://localhost:8080/demo.html
```

### 3. Use in Your Application

```html
<!DOCTYPE html>
<html>
<head>
  <title>My App</title>
</head>
<body>
  <div id="auth-container"></div>
  
  <script type="module">
    import { startAuth } from './SDK/index.js';
    
    // Start authentication flow
    await startAuth({
      flowType: 'login',        // or 'register'
      userid: 'user@example.com',
      rootElement: '#auth-container'
    });
  </script>
</body>
</html>
```

## 📦 SDK Components

### Core Modules

- **`config.js`** - Configuration settings (API endpoints, credentials)
- **`index.js`** - Main SDK entry point
- **`apiClient.js`** - HTTP client for API communication
- **`auth-controller.js`** - Authentication flow orchestration
- **`screens.js`** - UI components for auth flows
- **`device.js`** - Device fingerprinting utilities

### API Client

The `APIClient` class handles all HTTP communication:

```javascript
import { APIClient } from './SDK/apiClient.js';
import config from './SDK/config.js';

const api = new APIClient({
  baseUrl: config.apiBase,
  relyingParty: config.relyingParty,
  projectId: config.projectId,
  apiKey: config.apiKey
});

// Start auth flow
const response = await api.start({
  flow_type: 'login',
  context: { userid: 'user@example.com', device: {...} }
});
```

### Auth Controller

Manages the authentication state machine:

```javascript
import { createAuthController } from './SDK/auth-controller.js';

const controller = createAuthController(apiClient);

// Begin authentication
await controller.begin({
  flow_type: 'login',
  context: { userid, device }
});

// Select MFA method
await controller.chooseMethod('email_otp');

// Submit verification code
await controller.submitEvent('submit_code', { code: '123456' });
```

### Screens UI

Provides pre-built UI components for auth flows:

```javascript
import { setRoot, show } from './SDK/screens.js';

// Set where UI should render
setRoot('#auth-container');

// Show different screens
show('Loading', { message: 'Please wait...' });
show('OtpEntry', {
  session_id: '...',
  method: 'email_otp',
  masked_destination: 'u***@example.com',
  codeLength: 6,
  onSubmit: ({ code }) => { /* verify code */ }
});
show('Completed', {
  userid: 'user@example.com',
  session_token: 'tok_...'
});
```

Available screens:
- `Loading` - Loading indicator
- `Error` - Error display with retry
- `Completed` - Success screen with token
- `MfaMethodSelect` - Choose MFA method
- `OtpEntry` - Enter OTP code
- `ZkpRequest` - Request ZKP challenge
- `ZkpSubmit` - Submit ZKP signature

### Device Fingerprinting

Generate device fingerprints for desktop browsers:

```javascript
import { buildDesktopV1Device, buildStartContext } from './SDK/device.js';

// Build desktop fingerprint
const device = await buildDesktopV1Device({});

// Create context for auth flow
const context = buildStartContext({
  userid: 'user@example.com',
  device,
  extras: { source: 'web' }
});
```

For mobile apps, use `buildMobileV1Device()`:

```javascript
import { buildMobileV1Device } from './SDK/device.js';

const device = buildMobileV1Device({
  fingerprintHash: 'abc123...',
  appBundleId: 'com.example.app',
  cpuArch: 'arm64',
  deviceModel: 'iPhone 14 Pro',
  osVersion: '16.0'
});
```

## 🔧 Advanced Usage

### Custom API Client

```javascript
import { APIClient } from './SDK/apiClient.js';

const api = new APIClient({
  baseUrl: 'https://api.example.com',
  relyingParty: 'https://example.com',
  projectId: 'prod_project_123',
  apiKey: 'your-api-key',
  defaultHeaders: {
    'X-Custom-Header': 'value'
  }
});
```

### Custom UI

You can build your own UI and use just the controller:

```javascript
import { createAuthController } from './SDK/auth-controller.js';
import { APIClient } from './SDK/apiClient.js';
import config from './SDK/config.js';

const api = new APIClient({
  baseUrl: config.apiBase,
  relyingParty: config.relyingParty,
  projectId: config.projectId,
  apiKey: config.apiKey
});

const controller = createAuthController(api);

// Your custom UI logic
async function customLogin(userid) {
  const device = await buildDesktopV1Device({});
  const context = buildStartContext({ userid, device });
  
  const response = await controller.begin({
    flow_type: 'login',
    context
  });
  
  // Handle response and render your custom UI
}
```

### Error Handling

```javascript
try {
  await startAuth({
    flowType: 'login',
    userid: 'user@example.com'
  });
} catch (error) {
  console.error('Auth failed:', error.message);
  // error.status - HTTP status code
  // error.body - Response body
}
```

## 🔐 Security Features

- **Device Fingerprinting**: Generates unique device identifiers using canvas/WebGL fingerprints
- **Multi-Factor Authentication**: Supports SMS OTP, Email OTP
- **Zero-Knowledge Proofs**: Optional ZKP for trusted device validation
- **Secure Headers**: Automatic inclusion of security headers (X-Relying-Party, X-Project-ID, X-API-Key)
- **CSRF Protection**: Credentials included with requests

## 🎨 Customization

The SDK uses CSS variables for theming. Override these in your app:

```css
:root {
  --auth-bg: #fff;
  --auth-fg: #0f172a;
  --auth-muted: #64748b;
  --auth-border: #e2e8f0;
  --auth-brand: #2563eb;
  --auth-danger: #dc2626;
  --auth-ok: #16a34a;
}
```

## 📝 API Reference

### Configuration Options

| Option | Type | Description | Required |
|--------|------|-------------|----------|
| `apiBase` | string | Base URL for the auth API | Yes |
| `relyingParty` | string | Your application's URL | Yes |
| `projectId` | string | Hawcx project identifier | Yes |
| `apiKey` | string | API key for authentication | No |
| `defaultHeaders` | object | Additional HTTP headers | No |

### Flow Types

- `login` - Standard login flow
- `register` - New user registration
- `mfa` - Multi-factor authentication
- `device_bootstrap` - Device trust establishment

## 🐛 Troubleshooting

### CORS Issues

Ensure your API server allows requests from your domain:

```python
# FastAPI example
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:8080"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### Module Loading Errors

Make sure `package.json` has `"type": "module"` and you're using a web server (not `file://`):

```bash
npm run serve
# or
python3 -m http.server 8080
```

## 📄 License

ISC

## 🤝 Support

For issues or questions, please contact the Hawcx team.

npm run serve
http://localhost:8080/demo.html