// Imports global types
import "@twilio-labs/serverless-runtime-types";
// Fetches specific types
import {
  Context,
  ServerlessCallback,
  ServerlessFunctionSignature,
} from "@twilio-labs/serverless-runtime-types/types";

import { MyContext } from "../../types/twilio";
import { SendToSlackEvent } from "../../types/events";

export const handler: ServerlessFunctionSignature<MyContext, SendToSlackEvent> =
  async function (
    context: Context<MyContext>,
    event: SendToSlackEvent,
    callback: ServerlessCallback
  ) {
    try {
      console.log(`[SendToSlack] Sending summary to Slack`);

      // Validate webhook URL is configured
      if (!context.SLACK_WEBHOOK) {
        console.error(`[SendToSlack] Error: SLACK_WEBHOOK not configured in environment`);
        return callback(`[SendToSlack] Error: SLACK_WEBHOOK not configured`);
      }

      // Validate summary is provided
      if (!event.summary) {
        console.error(`[SendToSlack] Error: summary is required`);
        return callback(`[SendToSlack] Error: summary is required`);
      }

      console.log(`[SendToSlack] Webhook URL: ${context.SLACK_WEBHOOK}`);
      console.log(`[SendToSlack] Summary: ${event.summary.substring(0, 100)}...`);

      // Send to Slack webhook
      const response = await fetch(context.SLACK_WEBHOOK, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: event.summary
        }),
      });

      if (response.ok) {
        const responseText = await response.text();
        console.log(`[SendToSlack] Successfully sent to Slack. Response: ${responseText}`);

        return callback(null, {
          success: true,
          message: "Summary sent to Slack successfully"
        });
      } else {
        const errorText = await response.text();
        console.error(`[SendToSlack] Failed to send to Slack: ${response.status} - ${errorText}`);
        return callback(`[SendToSlack] Failed to send to Slack: ${response.status} - ${errorText}`);
      }
    } catch (error: any) {
      console.error(`[SendToSlack] Error: ${error.message}`);
      return callback(`[SendToSlack] Error: ${error.message}`);
    }
  };
