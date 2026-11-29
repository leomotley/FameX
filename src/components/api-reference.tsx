"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiEndpoints, mcpTools } from "@/lib/api-reference";

export function ApiReference({ origin }: { origin: string }) {
  return (
    <div className="fx-frame grid gap-10 px-6 py-12 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
      <nav className="hidden lg:block">
        <div className="sticky top-24 flex flex-col gap-1 text-sm">
          <a className="rounded-[10px] px-3 py-2 text-ink-muted hover:bg-surface hover:text-ink" href="#authentication">
            Authentication
          </a>
          <a className="rounded-[10px] px-3 py-2 text-ink-muted hover:bg-surface hover:text-ink" href="#errors">
            Errors
          </a>
          <a className="rounded-[10px] px-3 py-2 text-ink-muted hover:bg-surface hover:text-ink" href="#mcp">
            MCP
          </a>
          <Separator className="my-2" />
          {apiEndpoints.map((endpoint) => (
            <a key={endpoint.id} className="rounded-[10px] px-3 py-2 text-ink-muted hover:bg-surface hover:text-ink" href={`#${endpoint.id}`}>
              {endpoint.id}
            </a>
          ))}
        </div>
      </nav>
      <div className="grid min-w-0 gap-10">
        <header>
          <h1 className="h1">API</h1>
          <p className="mt-3 max-w-2xl text-ink-muted">
            One POST endpoint. Send JSON or form fields. Every action uses the same key and returns JSON. Prices are in pounds per 1,000.
          </p>
        </header>

        <section id="authentication" className="grid gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>POST</Badge>
            <code className="font-mono text-sm">/api/v2</code>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Authentication</CardTitle>
              <CardDescription>Create a key in Account. It starts with fx_ and is shown once.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Field</TableHead>
                    <TableHead>Where</TableHead>
                    <TableHead>Description</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-mono">key</TableCell>
                    <TableCell>Body</TableCell>
                    <TableCell>Required on every request.</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-mono">action</TableCell>
                    <TableCell>Body</TableCell>
                    <TableCell>One of the actions below.</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell className="font-mono">Content-Type</TableCell>
                    <TableCell>Header</TableCell>
                    <TableCell>application/json or a form body. Form is used when the header is not JSON.</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <p className="text-sm text-ink-muted">60 requests a minute for an address. 120 requests a minute for a key.</p>
              <Example origin={origin} body={{ key: "fx_YOUR_KEY", action: "balance" }} response={{ balance: "12.40", currency: "GBP" }} />
            </CardContent>
          </Card>
        </section>

        <section id="errors" className="grid gap-4">
          <h2 className="h2">Errors</h2>
          <Card>
            <CardContent className="pt-5">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>HTTP</TableHead>
                    <TableHead>error</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    ["429", "Too many requests", "The address or key is over the limit."],
                    ["200", "Incorrect API key", "The key is missing or not recognised."],
                    ["200", "Invalid request", "The body could not be read."],
                    ["200", "Incorrect action", "action is not one of the actions below."],
                    ["200", "Not enough funds", "The balance does not cover the order."],
                    ["200", "Invalid link", "The link is missing or does not start with https://."],
                    ["200", "Quantity is out of range", "The quantity is outside the service minimum and maximum."],
                    ["200", "Service not found", "That service is not available."],
                    ["200", "Incorrect order ID", "The order is not on this account."],
                  ].map(([status, error, when]) => (
                    <TableRow key={error}>
                      <TableCell className="font-mono">{status}</TableCell>
                      <TableCell className="font-mono">{error}</TableCell>
                      <TableCell>{when}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>

        {apiEndpoints.map((endpoint) => (
          <section key={endpoint.id} id={endpoint.id} className="grid gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>POST</Badge>
              <code className="font-mono text-sm">/api/v2</code>
              <Badge>{endpoint.id}</Badge>
            </div>
            <Card>
              <CardHeader>
                <CardTitle>{endpoint.title}</CardTitle>
                <CardDescription>{endpoint.description}</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                {endpoint.params.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Parameter</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Required</TableHead>
                        <TableHead>Description</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {endpoint.params.map((param) => (
                        <TableRow key={param.name}>
                          <TableCell className="font-mono">{param.name}</TableCell>
                          <TableCell>{param.type}</TableCell>
                          <TableCell>{param.required ? "Yes" : "No"}</TableCell>
                          <TableCell>{param.description}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <p className="text-sm text-ink-muted">No parameters besides key and action.</p>
                )}
                <Example origin={origin} body={{ key: "fx_YOUR_KEY", ...endpoint.body }} response={endpoint.response} />
              </CardContent>
            </Card>
          </section>
        ))}

        <section id="mcp" className="grid gap-4">
          <h2 className="h2">MCP</h2>
          <Card>
            <CardHeader>
              <CardTitle>Connect a client</CardTitle>
              <CardDescription>
                The same account actions are tools at /api/mcp. Send Authorization: Bearer with the fx_ key, or an OAuth token from the FameX consent screen.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="font-mono text-sm">{origin}/api/mcp</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>API action</TableHead>
                    <TableHead>MCP tool</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mcpTools.map(([action, tool]) => (
                    <TableRow key={action}>
                      <TableCell className="font-mono">{action}</TableCell>
                      <TableCell className="font-mono">{tool}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}

function Example({ origin, body, response }: { origin: string; body: Record<string, string>; response: unknown }) {
  const json = JSON.stringify(body, null, 2);
  const form = new URLSearchParams(body).toString();
  const prettyCurl = `curl -X POST ${origin}/api/v2 \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify(body)}'`;
  return (
    <Tabs defaultValue="curl">
      <TabsList>
        <TabsTrigger value="curl">cURL</TabsTrigger>
        <TabsTrigger value="json">JSON</TabsTrigger>
        <TabsTrigger value="form">Form</TabsTrigger>
        <TabsTrigger value="response">Response</TabsTrigger>
      </TabsList>
      <TabsContent value="curl">
        <CodeBlock value={prettyCurl} />
      </TabsContent>
      <TabsContent value="json">
        <CodeBlock value={json} />
      </TabsContent>
      <TabsContent value="form">
        <CodeBlock value={`POST ${origin}/api/v2\nContent-Type: application/x-www-form-urlencoded\n\n${form}`} />
      </TabsContent>
      <TabsContent value="response">
        <CodeBlock value={JSON.stringify(response, null, 2)} />
      </TabsContent>
    </Tabs>
  );
}

function CodeBlock({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="absolute right-3 top-3"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
      <pre className="overflow-x-auto rounded-[12px] border border-line bg-bg p-4 pr-24 font-mono text-xs leading-5 text-ink">{value}</pre>
    </div>
  );
}
