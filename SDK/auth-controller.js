// auth-controller.js
import { show } from "./screens.js";

// You already have these implemented somewhere:
/// class Api { start(...); selectMethod(...); sendEvent(...); }
/// const api = new Api(...);

export function createAuthController(api) {
  let session_id = null;
  let currentPurpose = null; // server-driven
  let lastMethod = null;

  // Public entrypoint
  async function begin({ context }) {
    show("Loading", { message: "Starting…" });
    try {
      const startResp = await api.start({ context });
      session_id = startResp.session_id;
      currentPurpose = startResp.purpose; // e.g. "primary_auth" | "mfa" | "device_bootstrap"

      // Many backends immediately require method selection after /start
      // If your /start already includes methods, you can branch here.
      // Otherwise you'll call selectMethod once the user chooses.
      // For this demo we just expect the UI to call controller.chooseMethod.
      route(startResp);
    } catch (e) {
      show("Error", { detail: errorDetail(e), retry: () => begin({ context }) });
    }
  }

  // Called by the "MFA method select" screen
  async function chooseMethod(methodName, context = {}) {
    // Special case: If SMS OTP selected and no phone_number provided yet, show phone entry screen directly
    if (methodName === "sms_otp" && !context.phone_number) {
      show("PhoneNumberEntry", {
        session_id,
        purpose: currentPurpose,
        method: methodName,
        onSubmit: ({ phone_number }) => chooseMethod(methodName, { phone_number }),
      });
      return;
    }

    show("Loading", { message: `Sending ${methodName} challenge…` });
    try {
      console.log('chooseMethod called with:', { methodName, context, session_id });
      const resp = await api.selectMethod({ session_id, method: methodName, context });
      console.log('selectMethod response:', resp);
      currentPurpose = resp.purpose;
      lastMethod = resp.method;
      route(resp);
    } catch (e) {
      console.error('chooseMethod error:', e);
      show("Error", { detail: errorDetail(e), retry: () => chooseMethod(methodName, context) });
    }
  }

  // Called by input screens like OTP or ZKP submit
  async function submitEvent(event_type, data = {}, context = {}) {
    show("Loading", { message: "Verifying…" });
    try {
      const resp = await api.sendEvent({ session_id, event_type, data, context });

      // Purpose may change after successful verification (e.g., to "mfa")
      if (resp.purpose !== undefined && resp.purpose !== null) {
        currentPurpose = resp.purpose; // could be "", meaning completed
      }
      if (resp.method) lastMethod = resp.method;

      route(resp);
    } catch (e) {
      // Typical FastAPI errors have { detail }
      // Re-show the same input screen with inline error
      const detail = errorDetail(e);

      // Try to re-render the last input screen with error context.
      // If we can't infer it, show a generic error.
      const fallback = lastInputScreenFor(lastMethod, currentPurpose);
      if (fallback) {
        const model = { ...fallback.model, error: detail };
        show(fallback.screen, model);
      } else {
        show("Error", { detail, retry: () => submitEvent(event_type, data, context) });
      }
    }
  }

  // --- Router: response JSON -> (screenName, model) ---

  function route(resp) {
    const { screen, model } = mapResponseToScreen(resp);
    show(screen, attachHandlers(screen, model));
  }

  function mapResponseToScreen(resp) {
    const { purpose, status, next_step, method, payload = {}, session_token } = resp;

    // Terminal
    if (status === "completed" || next_step === "done") {
      return {
        screen: "Completed",
        model: {
          userid: payload?.userid,
          session_token,
          method: method || lastMethod,
        },
      };
    }

    // Method selection required (e.g., MFA step starts)
    if (status === "method_selection_required" && next_step === "choose_method") {
      return {
        screen: "MfaMethodSelect",
        model: {
          session_id,
          purpose,
          methods: payload?.methods || [], // [{ name, label, metadata }]
        },
      };
    }

    // OTP challenge issued (email or sms)
    if (status === "challenge_required" && next_step === "enter_code" && (method === "email_otp" || method === "sms_otp")) {
      return {
        screen: "OtpEntry",
        model: {
          session_id,
          purpose,
          method,
          masked_destination: payload?.masked_destination,
          codeLength: payload?.code_length || 6,
        },
      };
    }

    // ZKP bootstrap: request challenge
    if (purpose === "device_bootstrap" && status === "challenge_required" && next_step === "request_challenge" && method === "zkp") {
      return {
        screen: "ZkpRequest",
        model: { session_id, purpose },
      };
    }

    // ZKP bootstrap: submit signature (server returned challenge + r2)
    if (purpose === "device_bootstrap" && status === "challenge_required" && next_step === "submit_signature" && method === "zkp") {
      return {
        screen: "ZkpSubmit",
        model: {
          session_id,
          purpose,
          challenge: payload?.challenge,
          r2: payload?.r2,
        },
      };
    }

    // Fallback
    return {
      screen: "Error",
      model: { detail: `Unhandled combo: purpose=${purpose}, status=${status}, next_step=${next_step}, method=${method}` },
    };
  }

  // Bind controller actions expected by each screen
  function attachHandlers(screen, model) {
    if (screen === "MfaMethodSelect") {
      return {
        ...model,
        onSelect: (methodName) => chooseMethod(methodName),
      };
    }
    if (screen === "OtpEntry") {
      return {
        ...model,
        onSubmit: ({ code }) => submitEvent("submit_code", { code }),
        onResend: () => chooseMethod(model.method), // optional resend: re-issue challenge
      };
    }
    if (screen === "ZkpRequest") {
      return {
        ...model,
        onRequest: () => submitEvent("request_challenge"),
      };
    }
    if (screen === "ZkpSubmit") {
      return {
        ...model,
        onSubmit: ({ signature }) => submitEvent("submit_signature", { signature }),
      };
    }
    if (screen === "Error") {
      return {
        ...model,
        retry: () => begin({}), // customize if you want a smarter retry
      };
    }
    return model;
  }

  // Heuristic to re-show the last input screen when verification fails
  function lastInputScreenFor(method, purpose) {
    if (method === "email_otp" || method === "sms_otp") {
      return {
        screen: "OtpEntry",
        model: { session_id, purpose, method, masked_destination: "•••", codeLength: 6 },
      };
    }
    if (purpose === "device_bootstrap" && method === "zkp") {
      return { screen: "ZkpSubmit", model: { session_id, purpose } };
    }
    return null;
  }

  function errorDetail(e) {
    try {
      // If your _post throws with a JSON body like { detail: "..." }
      if (typeof e === "object" && e !== null) {
        if (e.detail) return e.detail;
        if (e.message) return e.message;
      }
      return String(e);
    } catch {
      return "Unknown error";
    }
  }

  return { begin, chooseMethod, submitEvent };
}
