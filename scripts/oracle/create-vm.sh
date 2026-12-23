#!/usr/bin/env bash
# =============================================================================
# create-vm.sh - create the Always Free demo VM. Run in OCI Cloud Shell, which
# is already signed in as you:
#
#   curl -fsSL <raw-url>/scripts/oracle/create-vm.sh -o create-vm.sh
#   SSH_PUBLIC_KEY="ssh-ed25519 AAAA..." bash create-vm.sh
#
# Creates (or reuses, by name) one network and one VM.Standard.A1.Flex with
# 2 OCPU / 12 GB / 100 GB disk, which is within the Always Free limits.
# Retries when the region has no free ARM capacity. Prints the public IP.
#
# No ARM capacity? During the 30-day free trial, trial credits can pay for an
# x86 VM instead (not Always Free: Oracle removes it when the trial ends):
#   SHAPE=VM.Standard.E4.Flex MEMORY_GB=16 bash create-vm.sh
# =============================================================================
set -euo pipefail

: "${OCI_TENANCY:?run this in OCI Cloud Shell}"
: "${SSH_PUBLIC_KEY:?set SSH_PUBLIC_KEY to your public key}"
RAW=${RAW:-https://raw.githubusercontent.com/bijit01012000/Tixolve/main}
RETRIES=${RETRIES:-60}
SHAPE=${SHAPE:-VM.Standard.A1.Flex}
OCPUS=${OCPUS:-2}
MEMORY_GB=${MEMORY_GB:-12}
C=$OCI_TENANCY
NAME=${NAME:-tixolve-demo}

# Prints an existing OCID, or nothing.
find_id() {
  local id; id=$("$@" --query 'data[0].id' --raw-output 2>/dev/null || true)
  [ "$id" = "null" ] || echo "$id"
}

VM=$(find_id oci compute instance list -c "$C" --display-name $NAME --lifecycle-state RUNNING)
if [ -z "$VM" ]; then
  VCN=$(find_id oci network vcn list -c "$C" --display-name tixolve-vcn --lifecycle-state AVAILABLE)
  if [ -z "$VCN" ]; then
    echo "-> creating network"
    VCN=$(oci network vcn create -c "$C" --display-name tixolve-vcn --cidr-blocks '["10.0.0.0/16"]' \
      --dns-label tixolve --wait-for-state AVAILABLE --query data.id --raw-output)
  fi

  IGW=$(find_id oci network internet-gateway list -c "$C" --vcn-id "$VCN")
  [ -n "$IGW" ] || IGW=$(oci network internet-gateway create -c "$C" --vcn-id "$VCN" --is-enabled true \
    --display-name tixolve-igw --wait-for-state AVAILABLE --query data.id --raw-output)

  RT=$(oci network vcn get --vcn-id "$VCN" --query 'data."default-route-table-id"' --raw-output)
  oci network route-table update --rt-id "$RT" --force --route-rules \
    "[{\"destination\":\"0.0.0.0/0\",\"destinationType\":\"CIDR_BLOCK\",\"networkEntityId\":\"$IGW\"}]" >/dev/null

  # 22 = SSH (key only), 80 = certificate check + redirect, 443 = the app.
  SL=$(oci network vcn get --vcn-id "$VCN" --query 'data."default-security-list-id"' --raw-output)
  RULES=$(for p in 22 80 443; do
    printf '{"source":"0.0.0.0/0","protocol":"6","tcpOptions":{"destinationPortRange":{"min":%s,"max":%s}}},' $p $p
  done)
  oci network security-list update --security-list-id "$SL" --force \
    --ingress-security-rules "[${RULES}{\"source\":\"0.0.0.0/0\",\"protocol\":\"1\",\"icmpOptions\":{\"type\":3,\"code\":4}}]" >/dev/null

  SUBNET=$(find_id oci network subnet list -c "$C" --vcn-id "$VCN" --display-name tixolve-subnet)
  [ -n "$SUBNET" ] || SUBNET=$(oci network subnet create -c "$C" --vcn-id "$VCN" --display-name tixolve-subnet \
    --cidr-block 10.0.0.0/24 --dns-label demo --wait-for-state AVAILABLE --query data.id --raw-output)

  AD=$(oci iam availability-domain list -c "$C" --query 'data[0].name' --raw-output)
  IMAGE=$(oci compute image list -c "$C" --operating-system "Canonical Ubuntu" --operating-system-version 24.04 \
    --shape "$SHAPE" --sort-by TIMECREATED --sort-order DESC --query 'data[0].id' --raw-output)
  curl -fsSL "$RAW/scripts/oracle/cloud-init.yml" -o cloud-init.yml
  echo "$SSH_PUBLIC_KEY" > demo-key.pub

  for i in $(seq 1 "$RETRIES"); do
    echo "-> creating $SHAPE (attempt $i)"
    if VM=$(oci compute instance launch -c "$C" --availability-domain "$AD" --display-name $NAME \
        --shape "$SHAPE" --shape-config "{\"ocpus\":$OCPUS,\"memoryInGBs\":$MEMORY_GB}" \
        --image-id "$IMAGE" --boot-volume-size-in-gbs 100 \
        --subnet-id "$SUBNET" --assign-public-ip true \
        --ssh-authorized-keys-file demo-key.pub --user-data-file cloud-init.yml \
        --no-retry --query data.id --raw-output 2>err.log </dev/null); then
      break
    fi
    VM=""
    # Keep these two apart: "rate limited" says nothing about capacity.
    if grep -qi 'out of host capacity\|out of capacity' err.log; then
      echo "   OUT_OF_CAPACITY for $SHAPE, retrying in 90s"
    elif grep -q TooManyRequests err.log; then
      echo "   RATE_LIMITED by Oracle, retrying in 90s"
    else
      cat err.log; exit 1
    fi
    sleep 90
  done
  [ -n "$VM" ] || { echo "GAVE_UP after $RETRIES attempts"; exit 1; }
  oci compute instance get --instance-id "$VM" --wait-for-state RUNNING >/dev/null 2>&1 || true
fi

for _ in $(seq 1 30); do
  IP=$(oci compute instance list-vnics --instance-id "$VM" --query 'data[0]."public-ip"' --raw-output 2>/dev/null || true)
  [ -n "$IP" ] && [ "$IP" != "null" ] && { echo "VM_READY ip=$IP"; exit 0; }
  sleep 10
done
echo "VM created but no public IP yet: $VM"; exit 1
