resource "kubernetes_deployment" "sent-frontend" {
  metadata {
    name      = "sent-frontend"
    namespace = kubernetes_namespace.prod.metadata[0].name
  }
  spec {
    replicas = 2
    selector {
      match_labels = {
        app = "app"
      }
    }
    template {
      metadata {
        labels = {
          app = "app"
        }
      }
      spec {
        container {
          image = "techwmarcus/sentinel-frontend:v0.4.0"
          name  = "sentinel-ai"
          port {
            name           = "http"
            protocol       = "TCP"
            container_port = 8080
          }
          env_from {
            config_map_ref {
              name = kubernetes_config_map.app.metadata[0].name
            }
          }
          volume_mount {
            name       = "frontend-runtime-config"
            mount_path = "/usr/share/nginx/html/env-config.js"
            sub_path   = "env-config.js"
            read_only  = true
          }
        }
        volume {
          name = "frontend-runtime-config"
          config_map {
            name = kubernetes_config_map.frontend_runtime.metadata[0].name
          }
        }
      }
    }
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


resource "kubernetes_deployment" "backend" {
  metadata {
    name      = "sent-backend"
    namespace = kubernetes_namespace.prod.metadata[0].name
  }
  spec {
    replicas = 2
    selector {
      match_labels = {
        app = "backend"
      }
    }
    template {
      metadata {
        labels = {
          app = "backend"
        }
      }
      spec {
        enable_service_links = false
        container {
          image = "techwmarcus/sentinel-backend:v1"
          name  = "sentinel-ai-backend"
          port {
            name           = "http"
            protocol       = "TCP"
            container_port = 8000
          }
          env {
            name = "ALLOWED_ORIGINS"
            value_from {
              config_map_key_ref {
                name = kubernetes_config_map.app.metadata[0].name
                key  = "ALLOWED_ORIGINS"
              }
            }
          }
        }
      }
    }
  }
}

resource "kubernetes_service" "backend" {
  metadata {
    name      = "backend"
    namespace = kubernetes_namespace.prod.metadata[0].name
    labels = {
      app = "backend"
    }
  }
  spec {
    selector = {
      app = "backend"
    }
    port {
      port        = 8000
      target_port = 8000
    }
    type = "ClusterIP"
  }
}