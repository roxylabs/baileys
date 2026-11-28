export interface HtmlAppOptions {
  title?: string;
  label?: string;
  footer?: string;
  forwarded?: boolean;
  trustedSources?: string[];
  quoted?: any;
  contextInfo?: Record<string, any>;
  maxBytes?: number;
}
export interface HtmlAppValidation {
  valid: boolean;
  errors: string[];
  warnings: string[];
  bytes: number;
}
export declare function htmlSection(html: string, options?: { trustedSources?: string[] }): any;
export declare function checkHtmlApp(html: string, options?: { trustedSources?: string[]; maxBytes?: number }): HtmlAppValidation;
export declare function sendHtmlApp(sock: any, jid: string, html: string, options?: HtmlAppOptions): Promise<any>;
