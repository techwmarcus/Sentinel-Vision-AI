# Rancher and ingress Terraform guide

This guide documents [`rancher.tf`](./rancher.tf), which installs ingress-nginx,
cert-manager, and Rancher in the existing EKS cluster. It also describes how
Terraform discovers the ingress load balancer and builds the Rancher URL.

This configuration manages software inside the cluster. It does not create
the EKS cluster, VPC, or an AWS load balancer directly. AWS provisions the
load balancer in response to the Kubernetes Service created by the ingress
chart.

## Architecture and resource sequence

```mermaid
flowchart LR
    nsIngress[ingress-nginx namespace] --> ingress[Helm: ingress-nginx]
    ingress --> controllerSvc[ingress-nginx-controller Service]
    controllerSvc --> nlb[AWS internet-facing NLB]
    ingress --> wait[Wait 60 seconds]
    controllerSvc --> svcData[Read Service status hostname]
    nlb --> svcData
    wait --> dnsData[Resolve NLB hostname to A records]
    svcData --> dnsData
    nsCert[cert-manager namespace] --> cert[Helm: cert-manager]
    nsRancher[cattle-system namespace] --> rancher[Helm: Rancher]
    ingress --> rancher
    cert --> rancher
    dnsData --> rancher
    rancher --> output[rancher_url output]
``` 

Namespace resources are declared in [`namespaces.tf`](./namespaces.tf).
Terraform references their names when installing each Helm release.

## ingress-nginx and its AWS load balancer

The `helm_release.ingress_nginx` resource installs chart version `4.15.1` from
the ingress-nginx Helm repository as release `ingress-nginx` in the
`ingress-nginx` namespace.

- It explicitly depends on the ingress namespace.
- `wait = true` and `timeout = 600` make Terraform wait for the chart's
  resources, up to 600 seconds.
- The chart values annotate the controller Service with AWS load-balancer
  settings for an internet-facing Network Load Balancer (NLB).
- The chart creates the `ingress-nginx-controller` Service. AWS provisions the
  NLB for that Service; this Terraform file does not create an `aws_lb`
  resource.

The NLB is the inbound route for Kubernetes Ingress resources handled by the
NGINX controller. Rancher's chart is configured to create an Ingress using
class `nginx`. The Sentinel frontend's separate `LoadBalancer` Service is not
configured to use this ingress controller by this file.

## Load-balancer hostname and DNS lookup

After installing ingress-nginx, the configuration discovers the assigned AWS
address:

1. `time_sleep.wait_for_nlb_dns` waits 60 seconds after the ingress release is
   installed. This gives AWS time to provision the NLB and publish its DNS
   records; it is a fixed delay, not a readiness poll.
2. `data.kubernetes_service_v1.ingress_nginx` reads the controller Service's
   status and its load-balancer hostname.
3. `data.dns_a_record_set.nlb` resolves that hostname to IPv4 A records after
   the wait resource completes.
4. Rancher's hostname and the Terraform output use the first resolved address,
   `addrs[0]`.

The fixed wait may be insufficient if AWS takes longer than expected. If the
Service has no load-balancer hostname or the DNS lookup fails, inspect the
controller Service and AWS load-balancer provisioning before retrying:

```powershell
kubectl get service ingress-nginx-controller -n ingress-nginx
kubectl describe service ingress-nginx-controller -n ingress-nginx
```

The hostname is based on an IP under `sslip.io`, which provides DNS for names
containing an IP address. This is convenient for testing, but it is not a
custom domain managed by this Terraform configuration. Because the hostname
uses only the first resolved address, changes to NLB DNS answers can require a
Terraform refresh/apply to update the Rancher hostname and output.

## cert-manager

`helm_release.cert_manager` installs chart version `v1.12.2` from the Jetstack
chart repository into the `cert-manager` namespace. Its Helm values set
`installCRDs = true`, so the chart installs cert-manager's CustomResource
Definitions as part of this release.

Rancher declares an explicit dependency on this Helm release, so Terraform
installs cert-manager before Rancher. In the current Rancher values,
`ingress.tls.source` is `rancher`; Rancher manages its own ingress certificate.
This file does not configure a cert-manager Issuer/ClusterIssuer or select
cert-manager as Rancher's TLS source. Installing cert-manager alone does not
mean Rancher's certificate is issued by a public certificate authority.

## Rancher Helm release and URL

`helm_release.rancher` installs Rancher chart version `2.16.0` from the stable
Rancher chart repository in the `cattle-system` namespace.

| Setting | Configured behavior |
| --- | --- |
| `hostname` | `rancher.<first NLB IPv4 address>.sslip.io`; used by Rancher's Ingress and the output. |
| `replicas` | One Rancher replica. |
| `ingress.enabled` | Enables the Rancher Ingress. |
| `ingress.ingressClassName` | Selects the `nginx` ingress controller. |
| `ingress.tls.source` | `rancher`, so Rancher manages its own TLS certificate. |
| `bootstrapPassword` | Currently configured directly in Terraform; see [Credential handling](#credential-handling). |

Rancher explicitly depends on both the ingress-nginx and cert-manager Helm
releases. The hostname also references the DNS data source, so Terraform must
resolve the NLB address before rendering Rancher's Helm values. Terraform
exports the resulting HTTPS URL through the `rancher_url` output.

Retrieve the URL after apply with:

```powershell
terraform output -raw rancher_url
```

The configured Rancher-managed certificate may be self-signed and therefore
not trusted by a browser by default. For a production deployment, use a
domain you control and configure a trusted certificate source and appropriate
DNS records. The current configuration does not provision a custom domain or
publicly trusted certificate.

## Prerequisites

- Terraform installed.
- AWS CLI configured with credentials authorized to read the EKS cluster.
- Kubernetes access to the existing `Sentinel-AI` EKS cluster.
- Permission to read and write the Terraform state in the configured S3
  backend.
- `kubectl` and Helm installed for the optional inspection commands.

The Kubernetes and Helm providers authenticate using
`aws eks get-token --cluster-name Sentinel-AI`, as configured in
[`provider.tf`](./provider.tf). Ensure the active AWS identity has access to
the cluster and Terraform state before running these commands.

## Deploy and inspect

Run commands from the `kube-tf` directory in PowerShell. Initialize the
working directory and review the plan before applying:

```powershell
terraform init
terraform validate
terraform plan
terraform apply
```

After apply, inspect the Helm releases, controller Service, Rancher Ingress,
and URL:

```powershell
helm list -n ingress-nginx
helm list -n cert-manager
helm list -n cattle-system
kubectl get service ingress-nginx-controller -n ingress-nginx
kubectl get ingress -n cattle-system
terraform output -raw rancher_url
```

## Troubleshooting

### The ingress Service has no external hostname

Check the Service events and status:

```powershell
kubectl describe service ingress-nginx-controller -n ingress-nginx
kubectl get pods -n ingress-nginx
```

Confirm the AWS identity and cluster configuration can create the NLB. The
Terraform DNS lookup cannot succeed until Kubernetes reports a load-balancer
hostname for the controller Service.

### DNS lookup or Terraform apply fails

The configuration waits a fixed 60 seconds before resolving the Service
hostname. If AWS provisioning or DNS publication takes longer, inspect the
Service status and retry the Terraform plan/apply after the hostname is
available. The delay does not continually poll for readiness.

### Rancher URL loads with a certificate warning

The configured TLS source is Rancher-managed, not a certificate issued by a
configured public certificate authority. Use a domain you control and
configure a trusted certificate source for production use.

## Credential handling

The Rancher `bootstrapPassword` is currently set directly in `rancher.tf`.
Replace it with a securely managed value before applying in shared or
production environments, and do not commit credentials to source control.
Terraform state may contain sensitive Helm values, so restrict access to the
S3 state bucket and its encryption keys.
