// Main SDK entry point
// This file initializes the API client and auth controller with the config

import { APIClient } from "./apiClient.js";
import { createAuthController } from "./auth-controller.js";
import { setRoot, show } from "./screens.js";
import { buildDesktopV1Device, buildStartContext } from "./device.js";
import config from "./config.js";

// Initialize API client with config
const apiClient = new APIClient({
  baseUrl: config.apiBase,
  relyingParty: config.relyingParty,
  projectId: config.projectId,
  apiKey: config.apiKey,
  defaultHeaders: config.defaultHeaders
});

// Create auth controller
const authController = createAuthController(apiClient);

// Export initialized instances and utilities
export {
  apiClient,
  authController,
  setRoot,
  show,
  buildDesktopV1Device,
  buildStartContext
};

// Convenience function to start authentication flow
export async function startAuth({ 
  flowType = "login", 
  userid, 
  rootElement = null,
  deviceInfo = null 
} = {}) {
  // Set the root element for UI rendering
  if (rootElement) {
    setRoot(rootElement);
  } else {
    setRoot(null); // Will use default floating panel
  }
  
  // Build device fingerprint if not provided
  const device = deviceInfo || await buildDesktopV1Device({});
  
  // Build context
  const context = buildStartContext({ 
    userid, 
    device 
  });
  
  // Start the auth flow
  return authController.begin({ 
    flow_type: flowType, 
    context 
  });
}

export default {
  apiClient,
  authController,
  setRoot,
  show,
  buildDesktopV1Device,
  buildStartContext,
  startAuth
};

