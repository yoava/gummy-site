// Copy A for "Why Gummy" (docs/design/copy-and-facts.md), shared by the home page and /why-gummy/.
import type { Slug } from './products';

export interface Argument {
  title: string;
  text: string;
  tags: Slug[];
}

export const lead = 'Each tool does one job well. Put them together and they cover more of your day with agents.';
export const suiteHeading = 'Better as a set';
export const suiteLine = 'Use one, or pair them.';
export const safetyHeading = 'The heavy lifting is done for you';
export const safetyLine =
  'Best practices and security come built in, so you start with them in place instead of setting them up.';
export const closing = "Each tool's page lists what it does today and where it runs.";

export const suite: Argument[] = [
  {
    title: 'Pick the stack, then build on it',
    text: 'Stack Guru picks a stack and explains every package. ASDLC, still in development, is for building on it, one reviewed step at a time.',
    tags: ['stack-guru', 'asdlc'],
  },
  {
    title: 'Your notes, wherever your agents run',
    text: 'Agent Panel runs an agent inside Obsidian; Vault MCP lets agents elsewhere use the same notes, within rules you set.',
    tags: ['agent-panel', 'vault-mcp'],
  },
  {
    title: 'Every session in view',
    text: 'Agent Buddy is being built to watch your agent sessions and let you answer a question without switching windows.',
    tags: ['agent-buddy'],
  },
];

export const safety: Argument[] = [
  {
    title: 'Agents ask first',
    text: 'In Agent Panel, an edit shows its diff and a command shows what will run before anything changes, unless you have already allowed it in Claude Code or switched to Auto-approve.',
    tags: ['agent-panel'],
  },
  {
    title: 'No data from the plugin',
    text: 'Agent Panel itself makes no network requests and keeps no credentials or telemetry.',
    tags: ['agent-panel'],
  },
  {
    title: 'Access you decide',
    text: 'Vault MCP sits behind Cloudflare Access, and per-action rules say which notes an agent may read or change. Writes are off by default.',
    tags: ['vault-mcp'],
  },
  {
    title: 'Choices you can check',
    text: 'Stack Guru shows the reason for every package; code ranks the options, and AI only explains them.',
    tags: ['stack-guru'],
  },
];
