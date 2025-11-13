// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../../types/twilio";
import { MessagingResponseEvent } from "../../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, MessagingResponseEvent> =
  async function (
    context: Context<MyContext>,
    event: MessagingResponseEvent,
    callback: ServerlessCallback
  ) {
    const { verifyRequest } = require(Runtime.getAssets()['/utils.js'].path);
    try {
      if (!verifyRequest(context, event)) {
        console.error("Invalid token", event._token);
        return callback(new Error("Invalid token"));
      }

      const client = context.getTwilioClient();
      let from = event.Identity;
      if (from.startsWith("phone:")) {
        from = from.replace("phone:", "");
      }

      const [to] = event.SessionId.replace("webhook:messaging__", "").split("/");
      const body = event.Body;

      const message = await client.messages.create({
        from: to,
        to: from,
        body,
      });

      console.log(`message sent ${message.sid}`);

      callback(null, {});
    } catch (err) {
      console.error(err);
      return callback(null, {});
    }
  };
