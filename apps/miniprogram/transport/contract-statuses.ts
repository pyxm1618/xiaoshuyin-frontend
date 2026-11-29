// Generated index of declared HTTP status codes per operation, from
// packages/generated/openapi.json (the same-source OpenAPI contract). It lets the
// thin typed transport reject contract-undeclared statuses instead of casting an
// unknown status to a declared type. Regenerate with the script embedded in the
// contract test; the test fails if this file drifts from openapi.json.
export interface OperationStatuses {
  readonly success: readonly number[];
  readonly all: readonly number[];
}

export const operationStatuses: Readonly<Record<string, Readonly<Record<string, OperationStatuses>>>> = {
  "/api/v1/auth/logout": {
      post: { success: [204], all: [204, 401] }
  },
  "/api/v1/auth/wechat": {
      post: { success: [200], all: [200, 401, 422, 500, 503] }
  },
  "/api/v1/cases": {
      get: { success: [200], all: [200, 401, 403, 404, 409, 500] },
      post: { success: [201], all: [201, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}": {
      get: { success: [200], all: [200, 401, 404, 409, 500] }
  },
  "/api/v1/cases/{id}/assessments": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/current": {
      get: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/drafts": {
      post: { success: [201], all: [201, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/drafts/{version}": {
      patch: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/examples": {
      get: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/faq": {
      get: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/template": {
      get: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/{version}/confirm": {
      post: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/{version}/review": {
      post: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/contract/{version}/revise": {
      post: { success: [201], all: [201, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/roleplays": {
      post: { success: [200, 201], all: [200, 201, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/rate": {
      post: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/select": {
      post: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/digital-use/roleplays/{sessionId}/turns": {
      post: { success: [200, 201], all: [200, 201, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/goals": {
      post: { success: [200, 201], all: [200, 201, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/messages": {
      post: { success: [201], all: [201, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/participation-invites": {
      post: { success: [201], all: [201, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/problem-formulations/current": {
      get: { success: [200], all: [200, 401, 404, 409, 500] }
  },
  "/api/v1/cases/{id}/problem-formulations/{version}/confirm": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/problem-formulations/{version}/corrections": {
      post: { success: [201], all: [201, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/problem-formulations/{version}/dispute": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/scene": {
      get: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/scene/nodes/{nodeCode}": {
      get: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/cases/{id}/scene/nodes/{nodeCode}/responses": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500, 503] }
  },
  "/api/v1/cases/{id}/switch-primary": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/compliance/guardian-consents": {
      post: { success: [201], all: [201, 401, 403, 409, 422] }
  },
  "/api/v1/compliance/guardian-consents/requests": {
      post: { success: [201], all: [201, 401, 403, 404, 409, 422] }
  },
  "/api/v1/compliance/notices": {
      get: { success: [200], all: [200, 500] }
  },
  "/api/v1/compliance/profile": {
      get: { success: [200], all: [200, 401, 403] }
  },
  "/api/v1/consents": {
      get: { success: [200], all: [200, 401, 403, 409, 500] }
  },
  "/api/v1/consents/{id}/revoke": {
      post: { success: [200], all: [200, 401, 403, 409, 422] }
  },
  "/api/v1/families": {
      post: { success: [201], all: [201, 401, 403, 409, 422] }
  },
  "/api/v1/families/current": {
      get: { success: [200], all: [200, 401, 403, 404, 409] }
  },
  "/api/v1/families/{id}/members": {
      post: { success: [201], all: [201, 401, 403, 409, 422] }
  },
  "/api/v1/families/{id}/members/{personId}": {
      patch: { success: [200], all: [200, 401, 403, 409, 422] }
  },
  "/api/v1/identity-bindings/bootstrap": {
      post: { success: [200], all: [200, 401, 409, 422] }
  },
  "/api/v1/identity-bindings/candidate-decision": {
      post: { success: [200], all: [200, 401, 409, 422] }
  },
  "/api/v1/identity-bindings/pairing-decision": {
      post: { success: [200], all: [200, 401, 404, 409, 422] }
  },
  "/api/v1/identity-bindings/pending": {
      get: { success: [200], all: [200, 401, 404, 422] }
  },
  "/api/v1/identity-bindings/session": {
      post: { success: [200], all: [200, 401] }
  },
  "/api/v1/identity-bindings/status": {
      get: { success: [200], all: [200, 401] }
  },
  "/api/v1/me": {
      get: { success: [200], all: [200, 401] }
  },
  "/api/v1/participation-invites/{token}": {
      get: { success: [200], all: [200, 404, 500] }
  },
  "/api/v1/participation-invites/{token}/accept": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/participations/{id}": {
      get: { success: [200], all: [200, 401, 404, 500] }
  },
  "/api/v1/participations/{id}/decline": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/participations/{id}/withdraw": {
      post: { success: [200], all: [200, 401, 404, 409, 422, 500] }
  },
  "/api/v1/service-entry": {
      get: { success: [200], all: [200, 500] }
  },
  "/api/v1/staff/capability-grants": {
      post: { success: [200], all: [200, 401, 403, 409, 422, 500] }
  },
  "/api/v1/staff/capability-grants/{grantId}/revoke": {
      post: { success: [200], all: [200, 401, 403, 404, 409, 422, 500] }
  },
  "/api/v1/staff/me": {
      get: { success: [200], all: [200, 401, 500] }
  }
};
