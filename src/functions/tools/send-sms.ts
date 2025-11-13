// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { SendSmsEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, SendSmsEvent> =
  async function (
    context: Context<MyContext>,
    event: SendSmsEvent,
    callback: ServerlessCallback
  ) {
    const twilioClient = context.getTwilioClient();

    try {
      console.log(`[SendSms] Sending SMS to: ${event.to}`);

      // Use provided 'from' number or default to TWILIO_MOBILE_NUMBER
      const fromNumber = event.from || context.TWILIO_MOBILE_NUMBER;

      console.log(`[SendSms] From: ${fromNumber}, To: ${event.to}, Message: ${event.message}`);

      const message = await twilioClient.messages.create({
        to: event.to,
        from: fromNumber,
        body: event.message
      });

      console.log(`[SendSms] SMS sent successfully with SID: ${message.sid}`);

      return callback(null, {
        success: true,
        messageSid: message.sid
      });
    } catch (error: any) {
      console.error(`[SendSms] Error: ${error.message}`);
      return callback(`[SendSms] Error: ${error.message}`);
    }
  };
