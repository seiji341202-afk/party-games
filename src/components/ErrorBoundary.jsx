import { Component } from 'react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
    };
  }

  static getDerivedStateFromError() {
    return {
      hasError: true,
    };
  }

  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught an error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="screen-card result-card">
          <p className="eyebrow">ERROR</p>
          <h2>ゲームの表示中にエラーが発生しました</h2>
          <p>
            アプリ全体ではなく、この画面だけを止めています。
            ゲーム一覧に戻るか、再読み込みしてください。
          </p>

          <button
            type="button"
            className="primary-btn"
            onClick={() => window.location.reload()}
          >
            アプリを再読み込み
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}