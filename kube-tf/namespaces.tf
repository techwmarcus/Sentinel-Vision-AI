resource "kubernetes_namespace" "app" {
    metadata {
        name = "prod"
    }
}
resource "kubernetes_namespace" "app" {
    metadata {
        name = "dev"
    }
}
resource "kubernetes_namespace" "app" {
    metadata {
        name = "argocd"
    }
}
resource "kubernetes_namespace" "app" {
    metadata {
        name = "monitoring"
    }
}