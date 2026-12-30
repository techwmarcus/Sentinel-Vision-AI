resource "helm_release" "velero" {
  name             = "velero"
  repository       = "https://vmware-tanzu.github.io/helm-charts"
  chart            = "velero"
  version          = "12.2.5"
  namespace        = "velero"
  create_namespace = true
  timeout          = 600 # 10m timeout

  values = [
    yamlencode({
      snapshotsEnabled = true
      initContainers = [
        {
          name  = "velero-plugin-for-aws"
          image = "velero/velero-plugin-for-aws:v1.11.1"
          volumeMounts = [
            {
              mountPath = "/target"
              name      = "plugins"
            }
          ]
        }
      ]

      configuration = {
        backupStorageLocation = [
          {
            name     = "default"
            provider = "aws"
            bucket   = "sentinel-ai-backups-2004"
            config = {
              region = "us-east-2"
            }
          }
        ]
        volumeSnapshotLocation = [
          {
            name     = "default"
            provider = "aws"
            config = {
              region = "us-east-2"
            }
          }
        ]
      }
      schedules = {
        daily-ebs-backup = {
          disabled = false
          schedule = "CRON_TZ=America/Denver 0 * * * *"
          template = {
            ttl                     = "168h" 
            snapshotVolumes         = true   
            storageLocation         = "default"
            volumeSnapshotLocations = ["default"]
            includedNamespaces      = ["*"] 
            excludedNamespaces      = ["kube-system", "velero"]
          }
        }
      }

      credentials = {
        useSecret = false
      }
      serviceAccount = {
        server = {
          annotations = {
            "eks.amazonaws.com/role-arn" = "arn:aws::iam:920357261813:role/git-ops"
          }
        }
      }
    })
  ]
}

resource "aws_eks_addon" "snapshot_controller" {
  cluster_name = "Sentinel-AI"
  addon_name   = "snapshot-controller"
}
