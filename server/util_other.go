//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
)

func applyProcAttr(cmd *exec.Cmd) {}

func showError(title, text string) {
	fmt.Fprintf(os.Stderr, "%s: %s\n", title, text)
}
