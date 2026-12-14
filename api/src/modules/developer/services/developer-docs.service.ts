import { Injectable } from '@nestjs/common';
import {
  DEVELOPER_CAPABILITIES,
  DEVELOPER_API_SCOPES,
  DEVELOPER_SCOPE_DESCRIPTIONS,
  resolveDeveloperApiBaseUrl,
} from '../constants/developer-scopes';

@Injectable()
export class DeveloperDocsService {
  getScopedCapabilities(grantedScopes?: string[]) {
    if (!grantedScopes) {
      return DEVELOPER_CAPABILITIES;
    }
    return DEVELOPER_CAPABILITIES.filter((cap) =>
      cap.requiredScopes.every((s) => grantedScopes.includes(s)),
    );
  }

  buildOpenApiSpec(grantedScopes?: string[]) {
    const { apiBaseUrl } = resolveDeveloperApiBaseUrl();
    const capabilities = this.getScopedCapabilities(grantedScopes);
    const paths: Record<string, any> = {};

    for (const cap of capabilities) {
      const methodKey = cap.method.toLowerCase();
      const openApiPath = cap.path.replace(/^\/api\/v1/, '');
      if (!paths[openApiPath]) paths[openApiPath] = {};

      const parameters: any[] = [];
      const pathVarMatches = openApiPath.match(/\{([^}]+)\}/g) || [];
      for (const match of pathVarMatches) {
        const paramName = match.slice(1, -1);
        parameters.push({
          name: paramName,
          in: 'path',
          required: true,
          schema: { type: 'string' },
        });
      }

      if (cap.operationId === 'listCatalogProducts') {
        parameters.push(
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1, minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'categoryId', in: 'query', schema: { type: 'string' } },
          { name: 'categorySlug', in: 'query', schema: { type: 'string' } },
          { name: 'updatedSince', in: 'query', schema: { type: 'string', format: 'date-time' } },
          { name: 'featured', in: 'query', schema: { type: 'string', enum: ['true', 'false'] } },
        );
      }

      if (cap.requiresCustomerSession) {
        parameters.push({
          name: 'X-Customer-Token',
          in: 'header',
          required: true,
          description: 'Short-lived customer read session token obtained via /developer/auth/otp/verify',
          schema: { type: 'string' },
        });
      }

      if (cap.requiresIdempotencyKey) {
        parameters.push({
          name: 'Idempotency-Key',
          in: 'header',
          required: true,
          description: 'Unique 8–128 char idempotency key preventing duplicate transactions across retries',
          schema: { type: 'string' },
        });
      }

      const op: any = {
        operationId: cap.operationId,
        summary: cap.name,
        description: cap.description,
        tags: ['Developer Platform V1.1'],
        security: [{ ApiKeyAuth: [], HmacSignatureAuth: [] }],
        'x-required-scopes': cap.requiredScopes,
        'x-requires-customer-session': Boolean(cap.requiresCustomerSession),
        'x-requires-confirmation': Boolean(cap.requiresConfirmation),
        'x-requires-idempotency-key': Boolean(cap.requiresIdempotencyKey),
        parameters,
        responses: {
          '200': { description: 'Successful response' },
          '400': { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Authentication or HMAC signature error', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Insufficient scope, suspended app, or ownership denied', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Resource not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'Rate limit exceeded', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      };

      if (cap.method === 'POST') {
        op.requestBody = {
          required: true,
          content: {
            'application/json': {
              schema: this.getInputJsonSchema(cap.operationId),
            },
          },
        };
      }

      paths[openApiPath][methodKey] = op;
    }

    return {
      openapi: '3.0.3',
      info: {
        title: 'Print Bazaar 2.0 — Developer Platform API',
        version: '1.1.0',
        description:
          'General-purpose external integration API with HMAC-SHA256 request signing, scoped catalogue/pricing/shipping/inventory access, customer-authorized transactional checkout, quarantined S3 artwork uploads, Razorpay payment sessions, and durable signed webhooks.',
      },
      servers: [{ url: apiBaseUrl, description: 'Print Bazaar Production API Origin (AWS EC2 HTTPS)' }],
      components: {
        securitySchemes: {
          ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
          HmacSignatureAuth: {
            type: 'apiKey',
            in: 'header',
            name: 'X-Signature',
            description:
              'Lowercase hex HMAC-SHA256 over canonical string: METHOD\\nPATH\\nSORTED_QUERY\\nX-Timestamp\\nX-Nonce\\nSHA256_HEX(RAW_BODY)',
          },
        },
        schemas: {
          ErrorResponse: {
            type: 'object',
            properties: {
              statusCode: { type: 'integer' },
              code: { type: 'string' },
              message: { type: 'string' },
              requestId: { type: 'string' },
            },
          },
        },
      },
      paths,
    };
  }

  getInputJsonSchema(operationId: string): Record<string, any> {
    switch (operationId) {
      case 'listCatalogProducts':
        return {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            search: { type: 'string' },
            categorySlug: { type: 'string' },
            updatedSince: { type: 'string', format: 'date-time' },
          },
        };
      case 'getCatalogProductDetail':
        return {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string', description: 'Product UUID, slug, or SKU' },
          },
        };
      case 'validateCatalogOptions':
        return {
          type: 'object',
          required: ['productId', 'fieldValues'],
          properties: {
            productId: { type: 'string' },
            fieldValues: { type: 'object', additionalProperties: true },
          },
        };
      case 'calculateDynamicQuote':
        return {
          type: 'object',
          required: ['productId', 'quantity'],
          properties: {
            productId: { type: 'string', description: 'Product UUID, slug, or SKU' },
            quantity: { type: 'integer', minimum: 1 },
            fieldValues: { type: 'object', additionalProperties: true },
            variantLines: {
              type: 'array',
              items: {
                type: 'object',
                required: ['combination', 'quantity'],
                properties: {
                  combination: { type: 'object', additionalProperties: { type: 'string' } },
                  quantity: { type: 'integer', minimum: 1 },
                },
              },
            },
            hasArtwork: { type: 'boolean' },
            hasDesignService: { type: 'boolean' },
            hasReferenceImage: { type: 'boolean' },
            shippingPincode: { type: 'string', pattern: '^[1-9][0-9]{5}$' },
            deliveryMethod: { type: 'string', enum: ['COURIER', 'STORE_PICKUP'] },
            isInterState: { type: 'boolean' },
          },
        };
      case 'checkShippingServiceability':
        return {
          type: 'object',
          required: ['pincode'],
          properties: {
            pincode: { type: 'string', pattern: '^[1-9][0-9]{5}$' },
          },
        };
      case 'estimateShipping':
        return {
          type: 'object',
          required: ['quantity'],
          properties: {
            productId: { type: 'string' },
            quantity: { type: 'integer', minimum: 1 },
            destinationPincode: { type: 'string', pattern: '^[1-9][0-9]{5}$' },
            orderSubtotal: { type: 'number', minimum: 0 },
            deliveryMethod: { type: 'string', enum: ['COURIER', 'STORE_PICKUP'] },
          },
        };
      case 'getProductInventoryAvailability':
        return {
          type: 'object',
          required: ['productId'],
          properties: {
            productId: { type: 'string' },
          },
        };
      case 'requestCustomerOtp':
        return {
          type: 'object',
          required: ['identifier'],
          properties: {
            identifier: { type: 'string', description: 'Customer registered mobile number or email' },
            channel: { type: 'string', enum: ['SMS', 'WHATSAPP'], default: 'SMS' },
          },
        };
      case 'verifyCustomerOtp':
        return {
          type: 'object',
          required: ['challengeId', 'otp'],
          properties: {
            challengeId: { type: 'string' },
            otp: { type: 'string', pattern: '^[0-9]{6}$' },
          },
        };
      case 'getVerifiedCustomerOrder':
        return {
          type: 'object',
          required: ['orderNumber'],
          properties: {
            orderNumber: { type: 'string', example: 'PB-20260401-0042' },
          },
        };
      default:
        return { type: 'object', properties: {} };
    }
  }

  buildAiToolDefinitions(grantedScopes?: string[]) {
    const capabilities = this.getScopedCapabilities(grantedScopes);
    const { apiBaseUrl } = resolveDeveloperApiBaseUrl();

    return {
      schemaVersion: '1.1.0',
      apiBaseUrl: `${apiBaseUrl}/developer`,
      authentication: {
        type: 'HMAC-SHA256',
        headers: ['X-API-Key', 'X-Timestamp', 'X-Nonce', 'X-Signature'],
        customerSessionHeader: 'X-Customer-Token (never pass raw customer tokens, OTPs, or secrets into AI model prompts)',
        idempotencyHeader: 'Idempotency-Key (required for transactional order creation)',
        canonicalFormat: 'METHOD\\nPATH\\nSORTED_QUERY\\nX-Timestamp\\nX-Nonce\\nSHA256_HEX(RAW_BODY)',
      },
      tools: capabilities.map((cap) => ({
        type: 'function',
        function: {
          name: cap.operationId,
          description: `${cap.name}: ${cap.description}`,
          parameters: this.getInputJsonSchema(cap.operationId),
        },
        httpBinding: {
          method: cap.method,
          path: cap.path,
          requiredScopes: cap.requiredScopes,
          requiresCustomerSession: Boolean(cap.requiresCustomerSession),
          requiresConfirmation: Boolean(cap.requiresConfirmation),
          requiresIdempotencyKey: Boolean(cap.requiresIdempotencyKey),
          mutatesBusinessState: Boolean(cap.mutatesBusinessState),
          responseSchemaRef: cap.schemaRef,
        },
      })),
    };
  }

  buildPostmanCollection() {
    const { apiBaseUrl } = resolveDeveloperApiBaseUrl();
    const origin = apiBaseUrl.replace(/\/api\/v1$/, '');

    return {
      info: {
        name: 'Print Bazaar 2.0 — Developer Platform V1.0',
        schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
        description: 'Pre-configured HMAC-SHA256 signed requests for Print Bazaar 2.0 Developer Platform.',
      },
      variable: [
        { key: 'API_ORIGIN', value: origin },
        { key: 'API_KEY', value: 'pb_live_REPLACE_WITH_YOUR_KEY' },
        { key: 'API_SECRET', value: 'pbs_REPLACE_WITH_YOUR_SECRET' },
        { key: 'CUSTOMER_TOKEN', value: '' },
      ],
      event: [
        {
          listen: 'prerequest',
          script: {
            type: 'text/javascript',
            exec: [
              'const crypto = require("crypto-js");',
              'const ts = Math.floor(Date.now() / 1000).toString();',
              'const nonce = pm.variables.replaceIn("{{$guid}}");',
              'const method = pm.request.method.toUpperCase();',
              'const path = "/" + pm.request.url.path.join("/");',
              'const queryParams = pm.request.url.query.all().filter(q => !q.disabled).sort((a,b) => a.key.localeCompare(b.key)).map(q => encodeURIComponent(q.key) + "=" + encodeURIComponent(q.value)).join("&");',
              'const body = pm.request.body && pm.request.body.raw ? pm.request.body.raw : "";',
              'const bodyHash = crypto.SHA256(body).toString(crypto.enc.Hex);',
              'const canonical = [method, path, queryParams, ts, nonce, bodyHash].join("\\n");',
              'const sig = crypto.HmacSHA256(canonical, pm.collectionVariables.get("API_SECRET")).toString(crypto.enc.Hex);',
              'pm.request.headers.upsert({ key: "X-API-Key", value: pm.collectionVariables.get("API_KEY") });',
              'pm.request.headers.upsert({ key: "X-Timestamp", value: ts });',
              'pm.request.headers.upsert({ key: "X-Nonce", value: nonce });',
              'pm.request.headers.upsert({ key: "X-Signature", value: sig });',
            ],
          },
        },
      ],
      item: DEVELOPER_CAPABILITIES.map((cap) => ({
        name: cap.name,
        request: {
          method: cap.method,
          header: cap.requiresCustomerSession
            ? [
                { key: 'Content-Type', value: 'application/json' },
                { key: 'X-Customer-Token', value: '{{CUSTOMER_TOKEN}}' },
              ]
            : [{ key: 'Content-Type', value: 'application/json' }],
          url: {
            raw: `{{API_ORIGIN}}${cap.path}`,
            host: ['{{API_ORIGIN}}'],
            path: cap.path.replace(/^\//, '').split('/'),
          },
          ...(cap.method === 'POST'
            ? { body: { mode: 'raw', raw: JSON.stringify(this.getSampleBody(cap.operationId), null, 2) } }
            : {}),
        },
      })),
    };
  }

  getSampleBody(operationId: string): Record<string, any> {
    switch (operationId) {
      case 'validateCatalogOptions':
        return {
          productId: 'seed-premium-business-cards',
          fieldValues: { paper_stock: '350_gsm_art_card', lamination: 'matte_lamination' },
        };
      case 'calculateDynamicQuote':
        return {
          productId: 'seed-premium-business-cards',
          quantity: 1000,
          fieldValues: { paper_stock: '350_gsm_art_card' },
          hasArtwork: true,
          hasDesignService: false,
          shippingPincode: '560001',
          deliveryMethod: 'COURIER',
        };
      case 'checkShippingServiceability':
        return { pincode: '560001' };
      case 'estimateShipping':
        return {
          productId: 'seed-premium-business-cards',
          quantity: 1000,
          destinationPincode: '560001',
          orderSubtotal: 1150,
          deliveryMethod: 'COURIER',
        };
      case 'requestCustomerOtp':
        return { identifier: '+919876543210', channel: 'SMS' };
      case 'verifyCustomerOtp':
        return { challengeId: 'chal-uuid-example', otp: '123456' };
      default:
        return {};
    }
  }

  getDocumentationBundle() {
    const { apiBaseUrl, origin } = resolveDeveloperApiBaseUrl();
    return {
      apiVersion: '1.0.0',
      apiBaseUrl: `${apiBaseUrl}/developer`,
      origin,
      canonicalSigningSpec: {
        algorithm: 'HMAC-SHA256',
        headers: {
          'X-API-Key': 'Your generated API Key (e.g., pb_live_...)',
          'X-Timestamp': 'Current Unix epoch timestamp in seconds (must be within ±300s)',
          'X-Nonce': 'Cryptographically unique request nonce (UUID v4, 12–128 chars)',
          'X-Signature': 'Lowercase hex HMAC-SHA256 signature computed with your API Secret',
        },
        canonicalFormat:
          'HTTP_METHOD + "\\n" + REQUEST_PATH + "\\n" + SORTED_QUERY_STRING + "\\n" + X_TIMESTAMP + "\\n" + X_NONCE + "\\n" + SHA256_HEX(RAW_BODY)',
      },
      scopes: DEVELOPER_API_SCOPES.map((scope) => ({
        scope,
        description: DEVELOPER_SCOPE_DESCRIPTIONS[scope],
      })),
      errorCodes: [
        { status: 400, code: 'VALIDATION_ERROR', description: 'Invalid request payload, quantity limits, or option combination' },
        { status: 401, code: 'INVALID_SIGNATURE / TIMESTAMP_EXPIRED / REPLAY_DETECTED / CREDENTIAL_EXPIRED', description: 'HMAC authentication failed or replay detected' },
        { status: 403, code: 'INSUFFICIENT_SCOPE / APPLICATION_SUSPENDED / ENVIRONMENT_MISMATCH / ORDER_OWNERSHIP_DENIED', description: 'Authorization or environment boundary violation' },
        { status: 404, code: 'PRODUCT_NOT_FOUND / ORDER_NOT_FOUND', description: 'Requested resource does not exist' },
        { status: 429, code: 'RATE_LIMIT_EXCEEDED', description: 'Per-minute or daily application rate limit exceeded' },
        { status: 503, code: 'OTP_PROVIDER_NOT_CONFIGURED / DEVELOPER_PLATFORM_DISABLED', description: 'Service or external dependency disabled' },
      ],
      sdkExamples: {
        nodejs: `import crypto from 'crypto';

const API_ORIGIN = '${origin}';
const API_KEY = process.env.PRINT_BAZAAR_API_KEY;
const API_SECRET = process.env.PRINT_BAZAAR_API_SECRET;

export async function callPrintBazaar(method, path, body = null, query = '') {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const nonce = crypto.randomUUID();
  const rawBody = body ? JSON.stringify(body) : '';
  const bodyHash = crypto.createHash('sha256').update(rawBody).digest('hex');
  const sortedQuery = new URLSearchParams(query).toString();
  const canonical = [method.toUpperCase(), path, sortedQuery, timestamp, nonce, bodyHash].join('\\n');
  const signature = crypto.createHmac('sha256', API_SECRET).update(canonical).digest('hex');

  const url = \`\${API_ORIGIN}\${path}\${sortedQuery ? '?' + sortedQuery : ''}\`;
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': API_KEY,
      'X-Timestamp': timestamp,
      'X-Nonce': nonce,
      'X-Signature': signature,
    },
    ...(body ? { body: rawBody } : {}),
  });
  return res.json();
}`,
        python: `import hashlib, hmac, json, os, time, uuid, requests
from urllib.parse import urlencode

API_ORIGIN = "${origin}"
API_KEY = os.environ["PRINT_BAZAAR_API_KEY"]
API_SECRET = os.environ["PRINT_BAZAAR_API_SECRET"]

def call_print_bazaar(method: str, path: str, body: dict | None = None, params: dict | None = None):
    ts = str(int(time.time()))
    nonce = str(uuid.uuid4())
    raw_body = json.dumps(body, separators=(",", ":")) if body is not None else ""
    body_hash = hashlib.sha256(raw_body.encode("utf-8")).hexdigest()
    sorted_query = urlencode(sorted((params or {}).items()))
    canonical = "\\n".join([method.upper(), path, sorted_query, ts, nonce, body_hash])
    sig = hmac.new(API_SECRET.encode("utf-8"), canonical.encode("utf-8"), hashlib.sha256).hexdigest()

    url = f"{API_ORIGIN}{path}" + (f"?{sorted_query}" if sorted_query else "")
    resp = requests.request(
        method, url, data=raw_body or None,
        headers={
            "Content-Type": "application/json",
            "X-API-Key": API_KEY,
            "X-Timestamp": ts,
            "X-Nonce": nonce,
            "X-Signature": sig,
        },
        timeout=15,
    )
    resp.raise_for_status()
    return resp.json()`,
        curl: `TS=$(date +%s)
NONCE=$(uuidgen)
PATH_STR="/api/v1/developer/connection"
BODY_HASH=$(printf "" | openssl dgst -sha256 | awk '{print $2}')
CANONICAL=$(printf "GET\\n%s\\n\\n%s\\n%s\\n%s" "$PATH_STR" "$TS" "$NONCE" "$BODY_HASH")
SIG=$(printf "%s" "$CANONICAL" | openssl dgst -sha256 -hmac "$PRINT_BAZAAR_API_SECRET" | awk '{print $2}')

curl -sS "${origin}\${PATH_STR}" \\
  -H "X-API-Key: $PRINT_BAZAAR_API_KEY" \\
  -H "X-Timestamp: $TS" \\
  -H "X-Nonce: $NONCE" \\
  -H "X-Signature: $SIG"`,
      },
      capabilities: DEVELOPER_CAPABILITIES,
    };
  }
}
