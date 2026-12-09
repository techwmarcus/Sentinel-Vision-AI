terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "6.75.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "2.26.1"
    }
  }
  backend "s3" {
    bucket         = "amarri-tf-state-920357261813-us-east-2-an"
    key            = "SentinelAI.tfstate"
    region         = "us-east-2"
  }

}

provider "aws" {
  region = "us-west-1"
}
