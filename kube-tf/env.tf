resource "kubernetes_config_map" "app" {
  metadata {
    name      = "app"
    namespace = kubernetes_namespace.prod.metadata[0].name
  }
  data = {
    "ALLOWED_ORIGINS" = "http://localhost,http://localhost:80,http://${kubernetes_service.app.status[0].load_balancer[0].ingress[0].hostname}"
    "BACKEND_HOST"    = "http://backend:8000"
  }
}

resource "kubernetes_service" "app" {
  metadata {
    name      = "app"
    namespace = kubernetes_namespace.prod.metadata[0].name
    labels = {
      app = "app"
    }
  }
  spec {
    selector = {
      app = "app"
    }
    port {
      port        = 80
      target_port = "http"
    }
    type = "LoadBalancer"
  }
}

resource "kubernetes_config_map" "frontend_runtime" {
  metadata {
    name      = "frontend-runtime"
    namespace = kubernetes_namespace.prod.metadata[0].name
  }
  data = {
    "env-config.js" = "window.__ENV__ = { WS_URL: (location.protocol === \"https:\" ? \"wss:\" : \"ws:\") + \"//backend:8000/ws/live\", API_URL: \"http://backend:8000\" };"
  }
}