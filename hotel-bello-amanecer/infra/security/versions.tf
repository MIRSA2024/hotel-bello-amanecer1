terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
  }
}

variable "region" {
  description = "Región de AWS (la cuenta gratuita usa us-east-2)"
  type        = string
  default     = "us-east-2"
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      Project   = "hotel-bello-amanecer"
      ManagedBy = "terraform"
    }
  }
}
