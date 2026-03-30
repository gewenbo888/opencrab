import { BaseSkill } from "./base.js";
import { ShellSkill } from "./builtin/shell.js";
import { FetchSkill } from "./builtin/fetch.js";
import { FilesystemSkill } from "./builtin/filesystem.js";

export { BaseSkill, ShellSkill, FetchSkill, FilesystemSkill };

const registry = new Map<string, BaseSkill>();

export function registerSkill(skill: BaseSkill): void {
  registry.set(skill.name, skill);
}

export function getSkill(name: string): BaseSkill | undefined {
  return registry.get(name);
}

export function getAllSkills(): BaseSkill[] {
  return [...registry.values()];
}

export function getSkillNames(): string[] {
  return [...registry.keys()];
}

/** Register all built-in skills. */
export function registerBuiltinSkills(): void {
  registerSkill(new ShellSkill());
  registerSkill(new FetchSkill());
  registerSkill(new FilesystemSkill());
}
