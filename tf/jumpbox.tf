resource "aws_instance" "jumpbox" {
  instance_type               = "t3.medium"
  ami                         = "ami-001c58187f2294b95"
  subnet_id                   = module.vpc.public_subnet_ids[0]
  vpc_security_group_ids      = [aws_security_group.jumpbox.id]
  associate_public_ip_address = true
  key_name                    = aws_key_pair.deployer.key_name
  tags = {
    Name = "jumpbox"
    env  = "dev"
  }
}

resource "aws_security_group" "jumpbox" {
  name        = "allow_ssh"
  description = "Allow ssh inbound traffic"
  vpc_id      = module.vpc.vpc_id

  tags = {
    Name = "allow_tls"
  }
}

resource "aws_vpc_security_group_ingress_rule" "allow_ssh_ipv4" {
  security_group_id = aws_security_group.jumpbox.id
  cidr_ipv4         = "66.219.209.162/32"
  from_port         = 22
  ip_protocol       = "tcp"
  to_port           = 22
}

resource "aws_vpc_security_group_egress_rule" "allow_ssh_ipv4" {
  security_group_id = aws_security_group.jumpbox.id
  cidr_ipv4         = "0.0.0.0/0"
  from_port         = 0
  ip_protocol       = "tcp"
  to_port           = 65535
}

resource "aws_key_pair" "deployer" {
  key_name   = "aws-deployer-key"
  public_key = file("~/.ssh/aws_key.pub")
}

output "jumpbox" {
  value = aws_instance.jumpbox.public_ip
}