##############################
#INGRESS NGINX
##############################
resource "helm_release" "ingress_nginx" {
  name       = "ingress-nginx"
  repository = "https://kubernetes.github.io/ingress-nginx"
  chart      = "ingress-nginx"
  namespace  = kubernetes_namespace.ingress-nginx.metadata[0].name
  version    = "4.15.1"
  wait       = true
  timeout    = 600
  depends_on = [kubernetes_namespace.ingress-nginx]

  values = [
    yamlencode({
      controller = {
        service = {
          annotations = {
            "service.beta.kubernetes.io/aws-load-balancer-type"            = "nlb"
            "service.beta.kubernetes.io/aws-load-balancer-scheme"          = "internet-facing"
          }
        }
      }
    })
  ]
}

resource "time_sleep" "wait_for_nlb_dns" {
  depends_on      = [helm_release.ingress_nginx]
  create_duration = "60s"
}

data "kubernetes_service_v1" "ingress_nginx" {
  metadata {
    name      = "ingress-nginx-controller"
    namespace = helm_release.ingress_nginx.namespace
  }

  depends_on = [helm_release.ingress_nginx]
}
data "dns_a_record_set" "nlb" {
  host = data.kubernetes_service_v1.ingress_nginx.status[0].load_balancer[0].ingress[0].hostname
  depends_on = [time_sleep.wait_for_nlb_dns]
}





##############################
#CERT MANAGER
##############################
resource "helm_release" "cert_manager" {
  name       = "cert-manager"
  repository = "https://charts.jetstack.io"
  chart      = "cert-manager"
  namespace  = kubernetes_namespace.cert-manager.metadata[0].name
  version    = "v1.12.2"

  values = [
    yamlencode({
      installCRDs = true
    })
  ]
}







##############################
#RANCHER
##############################
resource "helm_release" "rancher" {
  name       = "rancher"
  repository = "https://releases.rancher.com/server-charts/stable"
  chart      = "rancher"
  namespace  = kubernetes_namespace.cattle-system.metadata[0].name
  version    = "2.16.0"
  depends_on = [
    helm_release.ingress_nginx,
    helm_release.cert_manager,
  ]

  values = [
    yamlencode({
      hostname          = "rancher.${data.dns_a_record_set.nlb.addrs[0]}.sslip.io"
      bootstrapPassword = "amarri2004"
      replicas          = 1
      ingress = {
        enabled          = true
        ingressClassName = "nginx"
        tls = {
          source = "rancher"
        }
      }
    })
  ]

}

output "rancher_url" {
  value = "https://rancher.${data.dns_a_record_set.nlb.addrs[0]}.sslip.io"
}