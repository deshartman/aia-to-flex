// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../../types/twilio";
import { VoiceIncomingEvent } from "../../../types/events";
import twilio from "twilio";

export const handler: ServerlessFunctionSignature<MyContext, VoiceIncomingEvent> =
  async function (
    context: Context<MyContext>,
    event: VoiceIncomingEvent,
    callback: ServerlessCallback
  ) {
    const { getAssistantSid } = require(Runtime.getAssets()['/utils.js'].path);
    const assistantSid = await getAssistantSid(context, event);
    let greeting = event.greeting || "$VOICE_GREETING";
    if (greeting == "$VOICE_GREETING") {
      // Modify this parameter to customize your Assistant's default greeting
      greeting = "Thanks for calling; how can I help you?";
    }
    let voiceId = event.voiceId;
    if (!voiceId || voiceId == "$VOICE_ID") {
      // Modify this parameter to customize your Assistant's default voice
      voiceId = "en-US-Journey-O";
    }
    const voiceResponse = new twilio.twiml.VoiceResponse();
    const connect = voiceResponse.connect();
    connect.assistant({
      id: assistantSid,
      welcomeGreeting: greeting,
      voice: voiceId
    });
    const twiml = voiceResponse.toString();

    const response = new Twilio.Response();
    response.appendHeader("Content-Type", "text/xml");
    response.setBody(twiml);

    return callback(null, response);
  };
