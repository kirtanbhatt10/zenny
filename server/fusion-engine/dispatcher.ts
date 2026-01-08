import { CohereAgent } from "./agents/cohere.js";
import { AgentResponse } from "./agents/cohere.js";

export interface DispatchedResponse extends AgentResponse {
  agentName: string;
}

export class Dispatcher {
  private cohere: CohereAgent;

  constructor() {
    this.cohere = new CohereAgent();
  }

  async dispatch(
    message: string,
    history: Array<{ role: string; text: string }>
  ): Promise<DispatchedResponse[]> {
    const promises = [
      this.cohere.generate(message, history).then(r => ({ ...r, agentName: "cohere" })),
    ];

    const results = await Promise.allSettled(promises);
    const responses: DispatchedResponse[] = [];

    results.forEach(result => {
      if (result.status === "fulfilled") {
        responses.push(result.value);
      } else {
        console.error("Agent failed:", result.reason);
      }
    });

    return responses;
  }

  getAgentReliabilities(): Record<string, number> {
    return {
      cohere: this.cohere.getReliability(),
    };
  }
}