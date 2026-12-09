resource "kubernetes_deployment" "sent-frontend" {
    metadata {
        name = "sent-frontend"
        namespace = "prod"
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
                    image = "techwmarcus/sentinel-frontend:latest"
                    name  = "sentinel-ai"
                    port {
                        name           = "http"
                        protocol       = "TCP"
                        container_port = 8080
                    }
                }
            }
        }
    }
}

resource "kubernetes_service" "app" {
    metadata {
        name = "app"
        namespace = "prod"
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

resource  "kubernetes_manifest" "service_monitor" {
    manifest = {
        apiVersion = "monitoring.coreos.com/v1"
        kind       = "ServiceMonitor"
        metadata = {
            name      = "service-monitor"
            namespace = "monitoring"
            labels = {
                release = "prometheus-operator"
            }
        }
        spec = {
            selector = {
                matchLabels = {
                    app = "app"
                }
            }
            endpoints = [
                {
                    port     = "http"
                    interval = "30s"
                }
            ]
        }
    }
}