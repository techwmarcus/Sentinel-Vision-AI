terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.0"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 3.0"
    }
    dns = {
      source  = "hashicorp/dns"
      version = "~> 3.4"
    }
    time = {
      source  = "hashicorp/time"
      version = "~> 0.7"
    }
  }

  backend "s3" {
    bucket = "amarri-tf-state-920357261813-us-east-2-an"
    key    = "sent-k8s.tfstate"
    region = "us-east-2"
  }
}

data "terraform_remote_state" "sentinel_infrastructure" {
  backend = "s3"

  config = {
    bucket = "amarri-tf-state-920357261813-us-east-2-an"
    key    = "SentinelAI.tfstate"
    region = "us-east-2"
  }
}

data "aws_eks_cluster" "cluster" {
  name = "Sentinel-AI"
}

provider "aws" {
  region = "us-east-2"
}

provider "kubernetes" {
  host                   = data.aws_eks_cluster.cluster.endpoint
  cluster_ca_certificate = base64decode(data.aws_eks_cluster.cluster.certificate_authority[0].data)


  exec {
    api_version = "client.authentication.k8s.io/v1beta1"
    args        = ["eks", "get-token", "--cluster-name", data.aws_eks_cluster.cluster.name]
    command     = "aws"
  }
}

provider "helm" {
  kubernetes = {
    host                   = data.aws_eks_cluster.cluster.endpoint
    cluster_ca_certificate = base64decode(data.aws_eks_cluster.cluster.certificate_authority[0].data)

    exec = {
      api_version = "client.authentication.k8s.io/v1beta1"
      args        = ["eks", "get-token", "--cluster-name", data.aws_eks_cluster.cluster.name]
      command     = "aws"
    }
  }
}


