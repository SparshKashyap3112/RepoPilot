from agents.base_agent import BaseAgent


class AgentRegistry:

    def __init__(self):

        self.agents: dict[str, BaseAgent] = {}

    def register(self, agent: BaseAgent):

        if not isinstance(agent, BaseAgent):
            raise TypeError(
                "Only BaseAgent instances can be registered."
            )

        if agent.name in self.agents:
            raise ValueError(
                f"Agent already registered: {agent.name}"
            )

        self.agents[agent.name] = agent

        return True

    def get(self, agent_name: str):

        agent = self.agents.get(agent_name)

        if agent is None:
            raise KeyError(
                f"Agent not registered: {agent_name}"
            )

        return agent

    def list_agents(self):

        return list(self.agents.keys())

    def unregister(self, agent_name: str):

        if agent_name not in self.agents:
            return False

        del self.agents[agent_name]

        return True
