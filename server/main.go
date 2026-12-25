// 制作工具包 MakerKit 桌面启动器
// 把内嵌的单文件页面挂在 127.0.0.1 的回环端口上，然后用系统浏览器以应用窗口打开。
// 只监听本机回环，不对外暴露；退出由页面左下角「退出」按钮走 /api/shutdown。
package main

import (
	"context"
	"embed"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"time"
)

const appVersion = "1.2.1"

//go:embed web/index.html
var webFS embed.FS

var (
	versionFlag = flag.Bool("version", false, "打印版本号后退出")
	noBrowser   = flag.Bool("no-browser", false, "只启动服务，不自动打开浏览器")
	portFlag    = flag.Int("port", 47821, "监听端口，0 表示随机")
	logger      *log.Logger
	logPath     string
	shutdownCh  = make(chan struct{})
	onceClose   sync.Once
)

func main() {
	flag.Parse()
	setupLog()
	if *versionFlag {
		fmt.Println(appVersion)
		return
	}

	page, err := webFS.ReadFile("web/index.html")
	if err != nil {
		fatal("内嵌页面读取失败", err)
	}

	ln, port := listen()
	url := fmt.Sprintf("http://127.0.0.1:%d/", port)

	// guard 只放行「浏览器直接访问 127.0.0.1:端口」的请求：
	// 1) Host 必须是本机回环地址 —— 挡 DNS rebinding（evil.com 解析到 127.0.0.1 后
	//    用同源身份读本机服务）；
	// 2) 敏感接口（/api/shutdown）另外要求一个自定义请求头 —— 跨站页面发不出这个头，
	//    浏览器会先发预检、预检必然失败，于是再也无法用一条 <form>/fetch 把程序关掉。
	guard := func(next http.HandlerFunc, needHeader bool) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			if !loopbackHost(r.Host) {
				http.Error(w, "forbidden", http.StatusForbidden)
				return
			}
			if needHeader && r.Header.Get("X-MakerKit") != "1" {
				http.Error(w, "forbidden", http.StatusForbidden)
				return
			}
			next(w, r)
		}
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/", guard(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/" {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		io.WriteString(w, string(page))
	}, false))
	mux.HandleFunc("/api/shutdown", guard(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			http.Error(w, "仅支持 POST", http.StatusMethodNotAllowed)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"ok":true}`)
		logger.Println("收到退出请求，准备关闭")
		go func() { time.Sleep(120 * time.Millisecond); closeOnce() }()
	}, true))
	mux.HandleFunc("/api/ping", guard(func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `{"ok":true,"version":"`+appVersion+`"}`)
	}, false))

	srv := &http.Server{Handler: mux}
	go func() {
		if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Println("服务异常退出:", err)
		}
	}()

	logger.Printf("已启动 v%s，地址 %s，日志 %s", appVersion, url, logPath)

	if !*noBrowser {
		if err := openUI(url); err != nil {
			logger.Println("自动打开界面失败:", err)
			fallbackOpen(url)
		}
	}

	<-shutdownCh
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	_ = srv.Shutdown(ctx)
	logger.Println("已退出")
}

// loopbackHost 判断 Host 头是不是本机回环（含端口），用于防 DNS rebinding。
func loopbackHost(host string) bool {
	h := host
	if i := strings.LastIndex(h, ":"); i >= 0 && !strings.HasSuffix(h, "]") {
		h = h[:i]
	}
	h = strings.Trim(h, "[]")
	switch strings.ToLower(h) {
	case "127.0.0.1", "localhost", "::1":
		return true
	}
	return false
}

func closeOnce() {
	onceClose.Do(func() { close(shutdownCh) })
}

func listen() (net.Listener, int) {
	if ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *portFlag)); err == nil {
		return ln, ln.Addr().(*net.TCPAddr).Port
	}
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		fatal("无法监听本地端口", err)
	}
	return ln, ln.Addr().(*net.TCPAddr).Port
}

func setupLog() {
	dir, err := os.UserConfigDir()
	if err != nil || dir == "" {
		dir = os.TempDir()
	}
	dir = filepath.Join(dir, "MakerKit")
	_ = os.MkdirAll(dir, 0o755)
	logPath = filepath.Join(dir, "makerkit.log")
	f, err := os.OpenFile(logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		logger = log.New(os.Stderr, "", log.LstdFlags)
		return
	}
	logger = log.New(f, "", log.LstdFlags)
}

func fatal(msg string, err error) {
	text := msg
	if err != nil {
		text += "：" + err.Error()
	}
	if logger != nil {
		logger.Println("致命错误:", text)
	}
	showError("制作工具包", text+"\n\n日志：\n"+logPath)
	os.Exit(1)
}

// openUI 优先用 Chromium 系浏览器的 app 模式开一个独立小窗口，看起来像个原生应用。
func openUI(url string) error {
	switch runtime.GOOS {
	case "windows":
		for _, p := range []string{
			`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`,
			`C:\Program Files\Microsoft\Edge\Application\msedge.exe`,
			`C:\Program Files\Google\Chrome\Application\chrome.exe`,
			`C:\Program Files (x86)\Google\Chrome\Application\chrome.exe`,
		} {
			if _, err := os.Stat(p); err == nil {
				return run(p, "--app="+url, "--window-size=1280,880")
			}
		}
		return run("cmd", "/c", "start", "", url)
	case "darwin":
		for _, p := range []string{
			"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
			"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
			"/Applications/Chromium.app/Contents/MacOS/Chromium",
		} {
			if _, err := os.Stat(p); err == nil {
				return run(p, "--app="+url, "--window-size=1280,880")
			}
		}
		return run("open", url)
	default:
		for _, b := range []string{"google-chrome", "chromium", "chromium-browser", "microsoft-edge"} {
			if p, err := exec.LookPath(b); err == nil {
				return run(p, "--app="+url, "--window-size=1280,880")
			}
		}
		return run("xdg-open", url)
	}
}

func fallbackOpen(url string) {
	var err error
	switch runtime.GOOS {
	case "windows":
		err = run("cmd", "/c", "start", "", url)
	case "darwin":
		err = run("open", url)
	default:
		err = run("xdg-open", url)
	}
	if err != nil {
		logger.Println("兜底打开也失败:", err)
		showError("制作工具包", "服务已经在运行，但没能自动打开浏览器。\n请手动访问："+url)
	}
}

func run(name string, args ...string) error {
	cmd := exec.Command(name, args...)
	applyProcAttr(cmd)
	if err := cmd.Start(); err != nil {
		// cmd /c start 里的空标题参数需要保留
		if strings.Contains(err.Error(), "cannot run") {
			return err
		}
		return err
	}
	return nil
}
