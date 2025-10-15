// Helpers to construct DeviceInfo payloads compatible with API v1 schemas

export function buildMobileV1Device({
  fingerprintHash,
  appBundleId,
  cpuArch,
  deviceModel,
  osVersion,
}) {
  if (!fingerprintHash) throw new Error("fingerprintHash required");
  return {
    fp_version: "mobile_v1",
    fingerprint_hash: fingerprintHash,
    sdab_attributes: {
      appBundleId: appBundleId || "",
      cpuArch: cpuArch || "",
      deviceModel: deviceModel || "",
      osVersion: osVersion || "",
    },
  };
}

export function buildFlowContext({ userid, device, extras }) {
  return {
    userid: userid || undefined,
    device: device || undefined,
    extras: extras || {},
  };
}

export function buildStartContext({ userid, device, extras }) {
  if (!device) throw new Error("device is required for start context");
  return {
    userid: userid || undefined,
    device,
    extras: extras || {},
  };
}

// Desktop fingerprint helper mirroring DeviceInfoV1 fields from server schema
export async function buildDesktopV1Device({
  userAgent = navigator.userAgent,
  browserName = navigator.vendor || "",
  browserVersion = "",
  browserMajorVersion = "",
  vendor = navigator.vendor || "",
  platform = navigator.platform || "",
  languages = navigator.languages || [navigator.language],
  plugins = Array.from(navigator.plugins || []).map(p => p.name),
  mimeTypes = Array.from(navigator.mimeTypes || []).map(m => m.type),
  canvasFingerprint,
  webglFingerprint,
  webglVendor = "",
  webglRenderer = "",
  hardwareConcurrency = navigator.hardwareConcurrency || 4,
  platformName = navigator.platform || "",
  platformVersion = "",
  architecture = "",
}) {
  const canvasFp = canvasFingerprint || await _computeCanvasFingerprint();
  const webglFp = webglFingerprint || await _computeWebglFingerprint();
  
  // Get WebGL vendor and renderer info
  const webglInfo = _getWebglInfo();
  const finalWebglVendor = webglVendor || webglInfo.vendor;
  const finalWebglRenderer = webglRenderer || webglInfo.renderer;
  
  const fpString = `${platformName}:${browserName}:${webglFp}:${(languages||[]).slice().sort().join(',')}:${hardwareConcurrency}:${canvasFp}`;
  const fingerprintHash = await _sha256Hex(fpString);

  return {
    fp_version: "desktop_v1",
    fingerprint_hash: fingerprintHash,
    hardware_info: {
      cpu_cores: hardwareConcurrency,
      memory: (navigator.deviceMemory || 4),
      graphics_vendor: finalWebglVendor,
      touch_support: ("ontouchstart" in window) || false,
    },
    browser_signals: {
      user_agent: userAgent,
      browser_name: browserName,
      browser_version: browserVersion || userAgent,
      browser_major_version: browserMajorVersion || browserVersion || "unknown",
      vendor,
      platform,
      languages,
      plugins,
      mime_types: mimeTypes,
      canvas_fingerprint: canvasFp,
      webgl_fingerprint: webglFp,
      webgl_vendor: finalWebglVendor,
      webgl_renderer: finalWebglRenderer,
    },
    platform_details: {
      platform: platformName || platform,
      platform_version: platformVersion || "unknown",
      architecture: architecture || "unknown",
    },
  };
}

async function _computeCanvasFingerprint() {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.textBaseline = 'top';
  ctx.font = "14px 'Arial'";
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f60';
  ctx.fillRect(125,1,62,20);
  ctx.fillStyle = '#069';
  ctx.fillText('hawcx-fp', 2, 15);
  ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
  ctx.fillText('hawcx-fp', 4, 17);
  const b64 = c.toDataURL();
  return b64.slice(0, 64);
}

async function _computeWebglFingerprint() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
  if (!gl) return 'nogl';
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const vendor = debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : 'unknown';
  const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : 'unknown';
  return `${vendor}|${renderer}`;
}

function _getWebglInfo() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return { vendor: 'unknown', renderer: 'unknown' };
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) return { vendor: 'unknown', renderer: 'unknown' };
    return {
      vendor: gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || 'unknown',
      renderer: gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || 'unknown'
    };
  } catch (e) {
    return { vendor: 'unknown', renderer: 'unknown' };
  }
}

async function _sha256Hex(input) {
  // Check if crypto.subtle is available (requires secure context: HTTPS or localhost)
  if (!window.crypto || !window.crypto.subtle) {
    throw new Error(
      'Web Crypto API is not available. Please use HTTPS or localhost. ' +
      'The file:// protocol is not supported for security reasons.'
    );
  }
  
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input));
  const bytes = new Uint8Array(digest);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}


