declare module "imap-simple" {
  function connect(config: any): Promise<any>;
  export = { connect };
}

declare module "mailparser" {
  export function simpleParser(source: any): Promise<any>;
}
