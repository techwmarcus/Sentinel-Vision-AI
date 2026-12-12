resource "kubernetes_namespace" "prod" {
  metadata {
    name = "prod"
  }
}
resource "kubernetes_namespace" "dev" {
  metadata {
    name = "dev"
  }
}
resource "kubernetes_namespace" "argocd" {
  metadata {
    name = "argocd"
  }
}
resource "kubernetes_namespace" "monitoring" {
  metadata {
    name = "monitoring"
  }
}
resource "kubernetes_namespace" "cattle-system" {
  metadata {
    name = "cattle-system"
  }
}
resource "kubernetes_namespace" "cert-manager" {
  metadata {
    name = "cert-manager"
  }
}
resource "kubernetes_namespace" "ingress-nginx" {
  metadata {
    name = "ingress-nginx"
  }
}

