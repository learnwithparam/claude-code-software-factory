// Types for github-slugger 1.x, which ships without them.
declare module "github-slugger" {
  export default class GithubSlugger {
    static slug(value: string, maintainCase?: boolean): string;
    slug(value: string, maintainCase?: boolean): string;
    reset(): void;
  }
}
