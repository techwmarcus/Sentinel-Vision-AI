# Kubernetes cluster resources

This Terraform configuration manages application workloads and supporting
platform components in the existing AWS EKS cluster named `Sentinel-AI`. It
does not create the EKS cluster or its VPC; those resources are defined in the
repository's `tf/` configuration.

## Resource interaction

```mermaid
flowchart TB
    AWS[AWS account]
    S3[Terraform state in S3]
    EKS[Existing EKS cluster: Sentinel-AI]
    AWS --> EKS
    S3 -. Terraform state .-> EKS

    subgraph cluster["EKS cluster"]
        subgraph prod["prod namespace"]
            user[Browser / client]
            appSvc[app Service<br/>LoadBalancer :80]
            front[Frontend Deployment<br/>2 replicas :8080]
            appCfg[app ConfigMap<br/>origins and backend URL]
            runtimeCfg[frontend-runtime ConfigMap<br/>runtime env-config.js]
            backSvc[backend Service<br/>ClusterIP :8000]
            back[Backend Deployment<br/>2 replicas :8000]

            user --> appSvc --> front
            front -. env and mounted runtime config .-> appCfg
            front -. serves browser application .-> user
            user -. API / WebSocket requests .-> backSvc --> back
            back -. allowed origins .-> appCfg
        end

        subgraph ingressNs["ingress-nginx namespace"]
            ingress[ingress-nginx Helm release]
            nlb[AWS internet-facing Network Load Balancer]
            ingress --> nlb
        end

        subgraph certNs["cert-manager namespace"]
            cert[cert-manager Helm release<br/>installs CRDs]
        end

        subgraph rancherNs["cattle-system namespace"]
            rancher[Rancher Helm release<br/>Ingress class: nginx]
        end

        ingress -. provisions ingress controller .-> nlb
        ingress -. handles Rancher ingress traffic .-> rancher
        cert -. installed before Rancher .-> rancher
    end

    nlb -. Service hostname lookup and DNS resolution .-> url[Rancher URL<br/>sslip.io using resolved NLB IP]
```

The frontend is exposed through its own `LoadBalancer` Service. The ingress
controller's AWS Network Load Balancer is used for ingress traffic such as
Rancher; the current Terraform configuration does not define an Ingress
resource for the Sentinel application. The frontend's runtime configuration
uses the in-cluster address `backend:8000` for API and WebSocket requests. Since
those URLs are used by browser-side code, clients outside the cluster generally
cannot resolve that Kubernetes Service name; expose or proxy the backend
through a client-reachable address before relying on external browser access.

## Terraform files

| File | Resources and purpose |
| --- | --- |
| `provider.tf` | AWS EKS cluster lookup, Kubernetes and Helm providers, provider versions, and the S3 state backend. |
| `namespaces.tf` | `prod`, `dev`, `argocd`, `monitoring`, `cattle-system`, `cert-manager`, and `ingress-nginx` namespaces. |
| `deployment.tf` | Frontend and backend Deployments and Services in `prod`. |
| `env.tf` | Application ConfigMaps for allowed origins, backend URL, and frontend runtime configuration. |
| `rancher.tf` | ingress-nginx, cert-manager, and Rancher Helm releases; ingress NLB/DNS lookups; and the `rancher_url` output. |

For a resource-by-resource explanation, deployment sequence, operations, and
troubleshooting specific to Rancher and ingress, see the
[Rancher Terraform guide](./RANCHER_README.md).

## Prerequisites

- Terraform installed.
- AWS CLI configured with credentials authorized to read the EKS cluster and
  manage the Kubernetes resources, Helm releases, and load balancer.
- Network access to the EKS Kubernetes API endpoint.
- Permission to read and write the configured Terraform state in S3.

The Kubernetes and Helm providers authenticate using
`aws eks get-token --cluster-name Sentinel-AI`. Configure AWS credentials and
region access before running Terraform; the S3 backend is configured for
`us-east-2`.

## Apply changes

Run these commands from this directory in PowerShell:

```powershell
terraform init
terraform plan
terraform apply
```

Terraform creates the namespaces before installing the relevant Helm releases
and workloads. The ingress setup waits for the AWS load balancer, reads its
hostname, and resolves its address for the Rancher `sslip.io` hostname. After
apply completes, Terraform prints `rancher_url`.

To remove the managed resources, inspect the proposed changes first, then run:

```powershell
terraform plan -destroy
terraform destroy
```

Destroying these resources does not destroy the EKS cluster or VPC managed by
the separate `tf/` configuration.

## Credential handling

Review the Rancher `bootstrapPassword` value in `rancher.tf` before applying.
It is currently specified directly in Terraform configuration; replace it
with a securely managed value and avoid committing credentials to source
control. Terraform state can also contain sensitive values, so restrict access
to the S3 state bucket and its encryption keys.
