// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { SendRichMessageEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, SendRichMessageEvent> =
  async function (
    context: Context<MyContext>,
    event: SendRichMessageEvent,
    callback: ServerlessCallback
  ) {
    const twilioClient = context.getTwilioClient();

    // Set up CORS headers for cross-origin requests
    const response = new Twilio.Response();
    response.appendHeader("Access-Control-Allow-Origin", "*");
    response.appendHeader("Access-Control-Allow-Methods", "OPTIONS, POST, GET");
    response.appendHeader("Access-Control-Allow-Headers", "Content-Type");
    response.appendHeader("Content-Type", "application/json");

    // Log the entire incoming event for debugging
    console.log(`[SendRichMessage] Received event: ${JSON.stringify(event, null, 2)}`);

    // Log request headers and cookies
    if (event.request) {
      console.log(`[SendRichMessage] Request headers: ${JSON.stringify(event.request.headers, null, 2)}`);
      console.log(`[SendRichMessage] Request cookies: ${JSON.stringify(event.request.cookies, null, 2)}`);
    }

    // Log available environment variables (excluding sensitive credentials)
    console.log(`[SendRichMessage] Environment: DOMAIN_NAME=${context.DOMAIN_NAME}, ` +
                `MESSAGING_SERVICE_SID=${context.MESSAGING_SERVICE_SID || 'not set'}, ` +
                `FROM_NUMBER=${context.FROM_NUMBER || 'not set'}, ` +
                `TWILIO_MOBILE_NUMBER=${context.TWILIO_MOBILE_NUMBER || 'not set'}`);

    try {
      // Validate required parameters
      if (!event.contentSid) {
        console.error("[SendRichMessage] Missing required parameter: contentSid");
        response.setStatusCode(400);
        response.setBody({ error: "contentSid is required" });
        return callback(null, response);
      }

      // Get recipient from x-identity header if available, otherwise use event.to
      let toAddress = event.to;

      // Check if x-identity header is available in the request
      if (event.request?.headers?.["x-identity"]) {
        toAddress = event.request.headers["x-identity"];
        console.log(`[SendRichMessage] Using recipient from x-identity header: ${toAddress}`);
      } else if (!toAddress) {
        console.error("[SendRichMessage] No recipient found in either 'to' parameter or x-identity header");
        response.setStatusCode(400);
        response.setBody({ error: "Recipient ('to' parameter or x-identity header) is required" });
        return callback(null, response);
      }

      // Format the 'to' address with channel prefix if needed
      const channel = event.channel || "whatsapp";

      // If the to address doesn't already have a channel prefix, add it
      if (!toAddress.includes(":")) {
        toAddress = `${channel}:${toAddress}`;
      }

      // Convert "phone:" or "client:" prefix to "whatsapp:" if present
      if (toAddress.startsWith("phone:")) {
        const phoneNumber = toAddress.substring(6); // Remove "phone:" prefix
        toAddress = `whatsapp:${phoneNumber}`;
        console.log(`[SendRichMessage] Converted 'phone:' prefix to 'whatsapp:' for recipient: ${toAddress}`);
      } else if (toAddress.startsWith("client:")) {
        const phoneNumber = toAddress.substring(7); // Remove "client:" prefix
        toAddress = `whatsapp:${phoneNumber}`;
        console.log(`[SendRichMessage] Converted 'client:' prefix to 'whatsapp:' for recipient: ${toAddress}`);
      }

      // Parse content variables if provided
      let contentVariables;
      if (event.contentVariables) {
        try {
          contentVariables = JSON.parse(event.contentVariables);
          console.log(`[SendRichMessage] Parsed content variables: ${JSON.stringify(contentVariables)}`);
        } catch (error) {
          console.error("[SendRichMessage] Error parsing contentVariables:", error);
          response.setStatusCode(400);
          response.setBody({ error: "Invalid contentVariables JSON format" });
          return callback(null, response);
        }
      }

      // Determine from address - use sender parameter if provided, otherwise use environment variable
      const fromAddress = event.sender || context.FROM_NUMBER || context.TWILIO_MOBILE_NUMBER || null;

      if (!fromAddress && !context.MESSAGING_SERVICE_SID) {
        console.error("[SendRichMessage] No from address or messaging service SID provided");
        response.setStatusCode(400);
        response.setBody({
          error: "Either a sender parameter, FROM_NUMBER/TWILIO_MOBILE_NUMBER environment variable, or MESSAGING_SERVICE_SID is required"
        });
        return callback(null, response);
      }

      // Create message payload
      const messageOptions: any = {
        contentSid: event.contentSid,
        to: toAddress,
      };

      // Add messaging service SID if available
      if (context.MESSAGING_SERVICE_SID) {
        messageOptions.messagingServiceSid = context.MESSAGING_SERVICE_SID;
      }

      // Add from address if available
      if (fromAddress) {
        let formattedFromAddress = fromAddress;

        // Check if the from address needs a channel prefix
        if (!formattedFromAddress.includes(":")) {
          formattedFromAddress = `${channel}:${formattedFromAddress}`;
        }

        // Convert "phone:" or "client:" prefix to "whatsapp:" if present
        if (formattedFromAddress.startsWith("phone:")) {
          const phoneNumber = formattedFromAddress.substring(6); // Remove "phone:" prefix
          formattedFromAddress = `whatsapp:${phoneNumber}`;
          console.log(`[SendRichMessage] Converted 'phone:' prefix to 'whatsapp:' for sender: ${formattedFromAddress}`);
        } else if (formattedFromAddress.startsWith("client:")) {
          const phoneNumber = formattedFromAddress.substring(7); // Remove "client:" prefix
          formattedFromAddress = `whatsapp:${phoneNumber}`;
          console.log(`[SendRichMessage] Converted 'client:' prefix to 'whatsapp:' for sender: ${formattedFromAddress}`);
        }

        messageOptions.from = formattedFromAddress;
      }

      // Add content variables if available
      if (contentVariables) {
        messageOptions.contentVariables = JSON.stringify(contentVariables);
      }

      // Create and send the message
      console.log(
        `[SendRichMessage] Sending rich message with options: ${JSON.stringify(messageOptions, null, 2)}`
      );

      const message = await twilioClient.messages.create(messageOptions);

      // Log successful message creation
      console.log(`[SendRichMessage] Message sent with SID: ${message.sid}`);

      // Return success response
      response.setBody({
        success: true,
        messageSid: message.sid,
        status: message.status,
      });

      return callback(null, response);
    } catch (error: any) {
      // Log and return error
      console.error(`[SendRichMessage] Error sending message: ${error.message}`);
      response.setStatusCode(500);
      response.setBody({
        success: false,
        error: error.message || "An error occurred while sending the message",
      });

      return callback(null, response);
    }
  };