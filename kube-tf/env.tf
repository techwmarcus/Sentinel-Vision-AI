resource "kubernetes_config_map" "app" {
  metadata {
    name      = "app"
    namespace = kubernetes_namespace.prod.metadata[0].name
  }
  data = {
    "ALLOWED_ORIGINS"         = "http://localhost,http://localhost:80,http://${kubernetes_service.app.status[0].load_balancer[0].ingress[0].hostname},${data.terraform_remote_state.sentinel_infrastructure.outputs.https_url}"
    "CLOUDFRONT_URL"          = data.terraform_remote_state.sentinel_infrastructure.outputs.https_url
    "BACKEND_HOST"            = "0.0.0.0"
    "BACKEND_PORT"            = "8000"
    "MODEL_PATH"              = "yolo11n.pt"
    "CONFIDENCE_THRESHOLD"    = "0.35"
    "FRAME_RATE"              = "3.0"
    "MAX_FRAME_RATE"          = "5.0"
    "MAX_FRAME_SIZE"          = "2000000"
    "MAX_IMAGE_DIMENSION"     = "4096"
    "AUTH_TOKEN"              = "change-me"
    "INFERENCE_DEVICE"        = "cpu"
    "FACE_BLUR_ENABLED"       = "true"
    "PYTHONDONTWRITEBYTECODE" = "1"
    "PYTHONUNBUFFERED"        = "1"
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
    "env-config.js" = <<-EOT
      window.__ENV__ = ${jsonencode({
    WS_URL       = "${replace(data.terraform_remote_state.sentinel_infrastructure.outputs.https_url, "https://", "wss://")}/ws/live"
    API_URL      = "${data.terraform_remote_state.sentinel_infrastructure.outputs.https_url}/api"
    AUTH_TOKEN   = "change-me"
    FRAME_WIDTH  = "640"
    FRAME_RATE   = "3"
    JPEG_QUALITY = "0.72"
})};
    EOT
}
}