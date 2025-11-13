// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { randomUUID } from "crypto";

import { MyContext } from "../../../types/twilio";
import { MessagingIncomingEvent } from "../../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, MessagingIncomingEvent> =
  async function (
    context: Context<MyContext>,
    event: MessagingIncomingEvent,
    callback: ServerlessCallback
  ) {
    const { signRequest, getAssistantSid, sendMessageToAssistant } = require(Runtime.getAssets()['/utils.js'].path);
    const twiml = new Twilio.twiml.MessagingResponse();

    const assistantSid = await getAssistantSid(context, event);

    // using cookies for sessions so that a session persists for 4h (lifetime of cookie)
    const sessionId =
      event.request?.cookies?.["SESSION_ID"] ||
      `messaging__${event.To}/${randomUUID()}`;

    const token = await signRequest(context, event);
    const body = {
      body: event.Body,
      identity: event.From.startsWith("whatsapp:")
        ? event.From
        : `phone:${event.From}`,
      session_id: sessionId,
      webhook: `https://${context.DOMAIN_NAME}/channels/messaging/response?_token=${token}`,
    };

    const response = new Twilio.Response();
    response.setCookie("SESSION_ID", sessionId);
    response.appendHeader("content-type", "text/xml");
    response.setBody(twiml.toString());

    try {
      await sendMessageToAssistant(context, assistantSid, body);
    } catch (err) {
      console.error(err);
    }

    callback(null, response);
  };
