import { onRequestGet as __api_pair_approve_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\pair\\approve.js"
import { onRequestPost as __api_pair_approve_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\pair\\approve.js"
import { onRequestGet as __api_pair_claim_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\pair\\claim.js"
import { onRequestPost as __api_pair_claim_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\pair\\claim.js"
import { onRequestGet as __api_pair_start_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\pair\\start.js"
import { onRequestPost as __api_pair_start_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\pair\\start.js"
import { onRequestDelete as __api_devices_js_onRequestDelete } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\devices.js"
import { onRequestGet as __api_devices_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\devices.js"
import { onRequestGet as __api_me_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\me.js"
import { onRequestGet as __api_runs_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\runs.js"
import { onRequestPost as __api_runs_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\api\\runs.js"
import { onRequestGet as __r__id__js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\r\\[id].js"
import { onRequestGet as __u__handle__js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\u\\[handle].js"
import { onRequestPost as __u__handle__js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\u\\[handle].js"
import { onRequestGet as __feed_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\feed.js"
import { onRequestGet as __join_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\join.js"
import { onRequestPost as __join_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\join.js"
import { onRequestGet as __login_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\login.js"
import { onRequestPost as __login_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\login.js"
import { onRequestGet as __logout_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\logout.js"
import { onRequestPost as __logout_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\logout.js"
import { onRequestGet as __pair_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\pair.js"
import { onRequestPost as __pair_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\pair.js"
import { onRequestGet as __settings_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\settings.js"
import { onRequestPost as __settings_js_onRequestPost } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\settings.js"
import { onRequestGet as __index_js_onRequestGet } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\index.js"
import { onRequest as ___middleware_js_onRequest } from "C:\\Users\\THRONE\\Documents\\Default Project\\outpace-site\\functions\\_middleware.js"

export const routes = [
    {
      routePath: "/api/pair/approve",
      mountPath: "/api/pair",
      method: "GET",
      middlewares: [],
      modules: [__api_pair_approve_js_onRequestGet],
    },
  {
      routePath: "/api/pair/approve",
      mountPath: "/api/pair",
      method: "POST",
      middlewares: [],
      modules: [__api_pair_approve_js_onRequestPost],
    },
  {
      routePath: "/api/pair/claim",
      mountPath: "/api/pair",
      method: "GET",
      middlewares: [],
      modules: [__api_pair_claim_js_onRequestGet],
    },
  {
      routePath: "/api/pair/claim",
      mountPath: "/api/pair",
      method: "POST",
      middlewares: [],
      modules: [__api_pair_claim_js_onRequestPost],
    },
  {
      routePath: "/api/pair/start",
      mountPath: "/api/pair",
      method: "GET",
      middlewares: [],
      modules: [__api_pair_start_js_onRequestGet],
    },
  {
      routePath: "/api/pair/start",
      mountPath: "/api/pair",
      method: "POST",
      middlewares: [],
      modules: [__api_pair_start_js_onRequestPost],
    },
  {
      routePath: "/api/devices",
      mountPath: "/api",
      method: "DELETE",
      middlewares: [],
      modules: [__api_devices_js_onRequestDelete],
    },
  {
      routePath: "/api/devices",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_devices_js_onRequestGet],
    },
  {
      routePath: "/api/me",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_me_js_onRequestGet],
    },
  {
      routePath: "/api/runs",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_runs_js_onRequestGet],
    },
  {
      routePath: "/api/runs",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_runs_js_onRequestPost],
    },
  {
      routePath: "/r/:id",
      mountPath: "/r",
      method: "GET",
      middlewares: [],
      modules: [__r__id__js_onRequestGet],
    },
  {
      routePath: "/u/:handle",
      mountPath: "/u",
      method: "GET",
      middlewares: [],
      modules: [__u__handle__js_onRequestGet],
    },
  {
      routePath: "/u/:handle",
      mountPath: "/u",
      method: "POST",
      middlewares: [],
      modules: [__u__handle__js_onRequestPost],
    },
  {
      routePath: "/feed",
      mountPath: "/",
      method: "GET",
      middlewares: [],
      modules: [__feed_js_onRequestGet],
    },
  {
      routePath: "/join",
      mountPath: "/",
      method: "GET",
      middlewares: [],
      modules: [__join_js_onRequestGet],
    },
  {
      routePath: "/join",
      mountPath: "/",
      method: "POST",
      middlewares: [],
      modules: [__join_js_onRequestPost],
    },
  {
      routePath: "/login",
      mountPath: "/",
      method: "GET",
      middlewares: [],
      modules: [__login_js_onRequestGet],
    },
  {
      routePath: "/login",
      mountPath: "/",
      method: "POST",
      middlewares: [],
      modules: [__login_js_onRequestPost],
    },
  {
      routePath: "/logout",
      mountPath: "/",
      method: "GET",
      middlewares: [],
      modules: [__logout_js_onRequestGet],
    },
  {
      routePath: "/logout",
      mountPath: "/",
      method: "POST",
      middlewares: [],
      modules: [__logout_js_onRequestPost],
    },
  {
      routePath: "/pair",
      mountPath: "/",
      method: "GET",
      middlewares: [],
      modules: [__pair_js_onRequestGet],
    },
  {
      routePath: "/pair",
      mountPath: "/",
      method: "POST",
      middlewares: [],
      modules: [__pair_js_onRequestPost],
    },
  {
      routePath: "/settings",
      mountPath: "/",
      method: "GET",
      middlewares: [],
      modules: [__settings_js_onRequestGet],
    },
  {
      routePath: "/settings",
      mountPath: "/",
      method: "POST",
      middlewares: [],
      modules: [__settings_js_onRequestPost],
    },
  {
      routePath: "/",
      mountPath: "/",
      method: "GET",
      middlewares: [],
      modules: [__index_js_onRequestGet],
    },
  {
      routePath: "/",
      mountPath: "/",
      method: "",
      middlewares: [___middleware_js_onRequest],
      modules: [],
    },
  ]