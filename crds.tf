resource  "kubernetes_manifest" "service_monitor" {
    manifest = {
        apiVersion = "monitoring.coreos.com/v1"
        kind       = "ServiceMonitor"
        metadata = {
            name      = "service-monitor"
            namespace = kubernetes_namespace.monitoring.metadata[0].name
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