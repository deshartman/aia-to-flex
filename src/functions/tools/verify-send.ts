// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { VerifySendEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, VerifySendEvent> =
  async function (
    context: Context<MyContext>,
    event: VerifySendEvent,
    callback: ServerlessCallback
  ) {
    const twilioClient = context.getTwilioClient();
    // console.log("[VerifySend] Event object from:", event.from);

    try {
      console.log(`[VerifySend] Sending verification code to: ${event.from}`);
      // Generate a random 4 digit code for the calling number (event.From)
      const code = Math.floor(1000 + Math.random() * 9000);
      // Send the code using the send-sms function
      console.log(`[VerifySend] Sending code: ${code} to: ${event.from} from: ${context.TWILIO_MOBILE_NUMBER}`);

      await twilioClient.messages.create({
        to: event.from,
        from: context.TWILIO_MOBILE_NUMBER,
        body: `Your verification code is: ${code}`
      });

      console.log(`[VerifySend] Verification code sent successfully: ${code}`);
      console.log(`[VerifySend] Verification code sent successfully to: ${event.from}`);

      return callback(null, `${code}`);
    } catch (error: any) {
      return callback(`[VerifySend] Error: ${error}`);
    }
  };
