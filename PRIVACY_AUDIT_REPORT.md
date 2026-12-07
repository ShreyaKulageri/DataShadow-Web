# DataShadow Web Privacy Audit Report

**Audit date:** December 6, 2026
**Scope:** Browser profile processing and the Express profile-summary API in the current project.

## 1. Project overview

DataShadow is a browser-based personal-data minimization demo. A user can enter a name, email, phone number, age, and city. The dashboard classifies these inputs, derives an age band, previews a minimized summary, and can submit that summary to an Express backend.

This audit covers the current client request path, shared schema, and corresponding API validation. It is not a penetration test or an assessment of a production deployment, hosting environment, or third-party browser extensions.

## 2. Privacy architecture

The browser reads the profile fields and performs the age-band transformation locally. Before submission, the client creates a separate summary object using the shared contract in `public/profile-schema.js`. The browser sends that summary with `POST /api/profile-summary`.

The server validates the request against the same shared schema. It rejects objects with missing or additional fields, unsupported age bands, incorrect boolean types, or a completeness value outside the integer range 0–5. It returns a processing status and summary metadata; it does not persist the profile.

The profile API is separate from the health check (`GET /api/health`). The project contains no client-side persistence or service-worker offline cache.

## 3. Data processed locally

The following entered values are read and processed in the browser:

| Input | Browser-side use |
|---|---|
| Name | Counts toward profile completeness |
| Email | Determines `hasEmail`; browser input validation is applied |
| Phone | Determines `hasPhone` |
| Exact age | Validated and converted to an age band |
| City | Counts toward profile completeness |

The exact age is converted to one of `under-18`, `18-34`, `35-54`, `55-plus`, or `unknown`. `profileCompleteness` is calculated as the number of non-empty inputs, from 0 to 5. The form values remain in the page and browser memory while the page is open; the inspected code does not write them to local storage or cookies.

## 4. Data shared with the server

The approved request body contains exactly these four properties:

| Property | Type | Meaning |
|---|---|---|
| `ageBand` | string | Broad age category, not exact age |
| `hasEmail` | boolean | Whether an email was entered |
| `hasPhone` | boolean | Whether a phone number was entered |
| `profileCompleteness` | integer, 0–5 | Number of non-empty profile fields |

The name, email address, phone number, exact age, and city are not part of this summary. The server response does not return those values.

## 5. Network request verification

The request was captured in the browser while submitting fictional profile data. The observed request was:

```http
POST /api/profile-summary
Content-Type: application/json
```

```json
{
  "ageBand": "35-54",
  "hasEmail": true,
  "hasPhone": true,
  "profileCompleteness": 5
}
```

The captured body contained exactly those four keys. Checks for the fictional name, email, phone, exact age, and city in the request body found no matches. The browser displayed the success message after receiving HTTP 200 and confirming the expected server response (`status: "processed"` and four received fields).

## 6. Security findings

### Positive findings

- The client uses the shared schema to create the request body, endpoint, and method.
- The server uses the same schema for strict validation; extra keys are not silently accepted.
- The API limits JSON request bodies to 1 KB.
- Invalid additional fields and invalid property types are rejected with HTTP 400.
- The server does not store or log profile values in the inspected route.
- If the profile API is unavailable after the page has loaded, local calculations remain available and the UI reports that the server is unavailable.
- A simulated HTTP 400 displayed an error rather than a success message.

### Residual risks

- The project is a demo application, not a complete production security boundary. Browser memory and page execution can be exposed by a compromised browser, malicious extension, or script injection.
- The inspected Express server does not configure HTTPS, authentication, rate limiting, or a Content Security Policy. These controls should be addressed before public deployment, as appropriate to the deployment model.
- The summary is minimized, but derived values such as an age band and contact-presence flags can still be personal data depending on context and should be handled accordingly.

## 7. Issues identified

No raw-profile-data transmission or schema-validation issue was observed in the tested request path.

One offline limitation was identified: local processing continues when the API call fails **while the dashboard is already loaded**, but the project has no service worker or offline asset cache. A user cannot rely on loading or reloading the application with the server fully unavailable.

## 8. Recommendations

1. If full offline use is required, add and test a service worker or another deliberate offline asset strategy; do not cache profile submissions.
2. Before deployment beyond local/demo use, serve the application over HTTPS and configure appropriate security headers, including a Content Security Policy.
3. Consider rate limiting and authentication if the endpoint becomes public or is associated with user accounts.
4. Document the purpose and retention expectations for minimized summaries, and reassess whether all four values are necessary for the intended server operation.
5. Keep the shared schema and request-capture tests in place when changing the client or API.
6. Consider an explicit “clear profile” action or clearing form fields at the end of a session for shared-device use.

## 9. Final audit conclusion

For the tested profile-submit flow, DataShadow sends only the four approved minimized values. The original name, email, phone, exact age, and city were absent from the captured request. The Express endpoint validates the minimized schema strictly, and the success notification is gated on a successful, expected server response. Local transformation remains available during API outages after the page is loaded.

**Conclusion:** The tested data-minimization path behaved as intended. This is a scoped code-and-runtime audit, not a certification of the full application or its deployment. Address the offline asset limitation and deployment hardening recommendations before treating the demo as production-ready.

## Test evidence

| Test | Result |
|---|---|
| Browser submission with fictional profile; capture request URL, method, and body | Passed: `POST /api/profile-summary`; exactly four approved keys |
| Search captured request body for fictional raw profile values | Passed: no matches |
| Valid fictional minimized summary sent to Express | Passed: HTTP 200, `status: "processed"`, four fields received |
| Extra `email` property added to summary | Passed: rejected with HTTP 400 |
| `hasEmail` sent as a string instead of boolean | Passed: rejected with HTTP 400 |
| Simulated server HTTP 400 in browser | Passed: error shown; no success message |
