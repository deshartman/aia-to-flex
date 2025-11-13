// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { VerifyCodeEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, VerifyCodeEvent> =
  async function (
    context: Context<MyContext>,
    event: VerifyCodeEvent,
    callback: ServerlessCallback
  ) {
    console.log("[Verify Code] Event object:", event);

    try {
      // Check if a verification code has been included. If so, check the code, else generate one
      if (event.code) {
        console.log("[Verify Code] Verification code included in event object:", event.code);
        // Add checks for the code here based on the calling number (event.From and the code)
        const result = true; // Temp hack
        return callback(null, result);
      } else {
        const message = "No verification code included in event object.";
        console.log(message);
        return callback(null, message);
      }
    } catch (error: any) {
      return callback(`[Verify Code] Error: ${error}`);
    }
  };
